// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Gravador de Pas a pas. S'injecta a la pestanya mentre s'enregistra una guia.
 *  - Detecta els clics, els camps omplerts, les llistes, les caselles i les tecles importants.
 *  - Agrupa les accions d'un mateix pas: fer clic en un camp i escriure-hi és un sol pas.
 *  - No guarda mai el que s'escriu a les contrasenyes ni a altres camps sensibles; per defecte, no guarda cap text escrit.
 *  - Anota els desplaçaments llargs de la pàgina i els menús que s'obren passant-hi el ratolí per sobre,
 *    com a passos sense captura just abans de l'acció que els fa necessaris.
 *  - Mostra una barra petita per posar en pausa, capturar la pantalla a mà o acabar.
 * Tot es comunica només amb el Service Worker de l'extensió.
 */
import { actionable, boxOf, fieldKey, isSensitive, isTextField, labelOf, targetOf } from './inspect';
import { BAR_TEXT, type BarText } from './uiText';
import { isLang } from '../i18n/lang';
import type { Step, StepEvent } from '../shared/types';
import { findPersonal } from './personal';

interface HelloState {
  recording: boolean;
  lang: string;
  startedAt: number;
  pausedMs: number;
  pausedAt: number;
  steps: number;
  recordTyping: boolean;
}

interface Pending {
  id: string;
  el: Element;
  key: string;
  typed: boolean;
  /** Pas creat en entrar al camp amb el teclat: si no s'hi escriu res, s'esborra. */
  tentative: boolean;
  value?: string;
}

interface Hover {
  /** Element que obre el menú (el que es veu i té nom). */
  el: Element;
  /** Element que conté el menú que s'obre (el mateix o un ascendent, com un <li>). */
  scope: Element;
  at: number;
}

/** Tecles que desplacen la pàgina. */
const SCROLL_KEYS = ['PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'End', 'Home', ' '];

const W = window as unknown as { __pasapas?: { stop: () => void } };

if (!W.__pasapas) start();

function start(): void {
  let state: HelloState | null = null;
  let text: BarText = BAR_TEXT.ca;
  let host: HTMLElement | null = null;
  let shadow: ShadowRoot | null = null;
  let pending: Pending | null = null;
  let lastDown: { el: Element; at: number } | null = null;
  let timer = 0;
  let seq = 0;
  let lastId = '';
  /** Cada pas s'envia una sola vegada; els canvis posteriors esperen que el pas hagi arribat. */
  const sent = new Map<string, Promise<void>>();
  /** Desplaçament fet per la persona (roda, tecles, tàctil) des de l'últim pas, per element que es desplaça. */
  const scrolled = new Map<Element, number>();
  const lastTop = new WeakMap<Element, number>();
  let gestureAt = 0;
  /** Menús que s'obren en passar-hi el ratolí, des de l'últim pas. */
  let hovers: Hover[] = [];
  let lastStepAt = Date.now();

  const uid = () => `${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const send = <T = unknown>(msg: Record<string, unknown>) => chrome.runtime.sendMessage(msg).catch(() => undefined) as Promise<T | undefined>;
  const paused = () => !state || state.pausedAt > 0;
  const ours = (e: Event) => !!host && e.composedPath().includes(host);

  W.__pasapas = { stop };

  void send<HelloState>({ type: 'pap:hello' }).then((s) => {
    if (!s?.recording) {
      stop();
      return;
    }
    state = s;
    text = BAR_TEXT[isLang(s.lang) ? s.lang : 'ca'];
    mountBar();
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('focusin', onFocusIn, true);
    window.addEventListener('focusout', onFocusOut, true);
    window.addEventListener('input', onInput, true);
    window.addEventListener('change', onChange, true);
    window.addEventListener('pagehide', flush, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('wheel', onGesture, { capture: true, passive: true });
    window.addEventListener('touchmove', onGesture, { capture: true, passive: true });
    window.addEventListener('pointermove', onDrag, { capture: true, passive: true });
    window.addEventListener('pointerover', onPointerOver, true);
    const root = document.scrollingElement ?? document.documentElement;
    lastTop.set(root, root.scrollTop);
  });

  chrome.runtime.onMessage.addListener(onMessage);

  function onMessage(msg: { type?: string; state?: Partial<HelloState> }, _sender: unknown, reply: (r: unknown) => void): boolean | void {
    if (msg?.type === 'pap:doCapture') {
      if (!state || !host) return;
      void action('capture').then(() => reply(true));
      return true;
    }
    if (msg?.type === 'pap:stop') stop();
    else if (msg?.type === 'pap:state' && state && msg.state) {
      state = { ...state, ...msg.state };
      renderBar();
    }
  }

  function stop(): void {
    window.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('focusin', onFocusIn, true);
    window.removeEventListener('focusout', onFocusOut, true);
    window.removeEventListener('input', onInput, true);
    window.removeEventListener('change', onChange, true);
    window.removeEventListener('pagehide', flush, true);
    window.removeEventListener('scroll', onScroll, true);
    window.removeEventListener('wheel', onGesture, true);
    window.removeEventListener('touchmove', onGesture, true);
    window.removeEventListener('pointermove', onDrag, true);
    window.removeEventListener('pointerover', onPointerOver, true);
    chrome.runtime.onMessage.removeListener(onMessage);
    window.clearInterval(timer);
    host?.remove();
    host = null;
    delete W.__pasapas;
  }

  // ─── Passos ─────────────────────────────────────────────────────────────────────────────

  function base(el: Element, e?: PointerEvent): Omit<Step, 'shot' | 'at'> {
    return {
      id: uid(),
      kind: 'click',
      target: targetOf(el),
      label: labelOf(el),
      pageTitle: document.title,
      url: location.href,
      vw: window.innerWidth,
      vh: window.innerHeight,
      box: boxOf(el),
      point: e ? { x: Math.round(e.clientX), y: Math.round(e.clientY) } : undefined,
    };
  }

  /** Amaga la barra, espera que la pàgina es repinti i envia el pas perquè se'n faci la captura. */
  function emit(step: Omit<Step, 'shot' | 'at'>, shoot = true): Promise<void> {
    // Abans de l'acció, els passos que la fan possible: desplaçar-se i obrir un menú passant-hi el ratolí
    const before = [scrollStep(step), ...hoverSteps(step)].filter((x): x is Omit<Step, 'shot' | 'at'> => !!x);
    for (const b of before) void send({ type: 'pap:step', step: b, shoot: false });
    lastStepAt = Date.now();
    lastId = step.id;
    const p = emitNow(step, shoot);
    sent.set(step.id, p);
    if (sent.size > 20) sent.delete(sent.keys().next().value!);
    return p;
  }

  async function emitNow(step: Omit<Step, 'shot' | 'at'>, shoot: boolean): Promise<void> {
    if (shoot) hideBar(true);
    if (shoot) await new Promise((r) => requestAnimationFrame(() => r(null)));
    // Dades personals visibles a la captura: l'editor proposarà difuminar-les
    if (shoot) {
      const found = findPersonal();
      if (found.length) step = { ...step, found };
    }
    const res = await send<{ ok: boolean; steps?: number }>({ type: 'pap:step', step, shoot } satisfies StepEvent & { type: string });
    if (shoot) hideBar(false);
    if (res?.ok && state) {
      state.steps = res.steps ?? state.steps + 1;
      renderBar(true);
    }
  }

  function patch(id: string, p: Partial<Step>): void {
    void (sent.get(id) ?? Promise.resolve()).then(() => send({ type: 'pap:patch', id, patch: p }));
  }

  function remove(id: string): void {
    void (sent.get(id) ?? Promise.resolve()).then(() => send({ type: 'pap:remove', id }));
  }

  /** Tanca el camp que s'estava omplint: si s'hi ha escrit, el pas passa a ser «Escriu...». */
  function flush(): void {
    const p = pending;
    pending = null;
    if (!p) return;
    if (p.typed) patch(p.id, { kind: 'type', ...(p.value ? { value: p.value } : {}) });
    else if (p.tentative) remove(p.id);
  }

  // ─── Desplaçaments i menús de ratolí ───────────────────────────────────────────────────

  function onGesture(): void {
    gestureAt = Date.now();
  }

  /** Arrossegar la barra de desplaçament (o seleccionar text cap avall) també és desplaçar-se. */
  function onDrag(e: PointerEvent): void {
    if (e.buttons) gestureAt = Date.now();
  }

  function onScroll(e: Event): void {
    const t = e.target;
    const el = t instanceof Element ? t : document.scrollingElement ?? document.documentElement;
    const top = el.scrollTop;
    const prev = lastTop.get(el);
    lastTop.set(el, top);
    // Només compta el que fa la persona, no els salts de la pàgina (àncores, càrregues...)
    if (paused() || prev === undefined || Date.now() - gestureAt > 1200) return;
    scrolled.set(el, (scrolled.get(el) ?? 0) + top - prev);
  }

  /** Pas «Desplaça't...» si, des de l'últim pas, s'ha recorregut més de mitja pantalla. */
  function scrollStep(next: Omit<Step, 'shot' | 'at'>): Omit<Step, 'shot' | 'at'> | null {
    let best = 0;
    for (const [el, d] of scrolled) {
      const h = el === document.scrollingElement || el === document.documentElement ? window.innerHeight : el.clientHeight;
      if (el.isConnected && Math.abs(d) >= Math.max(160, h * 0.5) && Math.abs(d) > Math.abs(best)) best = d;
    }
    scrolled.clear();
    if (!best) return null;
    const named = next.label && next.kind !== 'capture' && next.kind !== 'key';
    return {
      id: uid(),
      kind: 'scroll',
      value: best > 0 ? 'down' : 'up',
      ...(named ? { label: next.label, target: next.target } : {}),
      pageTitle: document.title,
      url: location.href,
      vw: window.innerWidth,
      vh: window.innerHeight,
    };
  }

  /** L'element que obre un menú en passar-hi el ratolí (o null). */
  function menuOpener(start: Element): Hover | null {
    let el: Element | null = start;
    for (let depth = 0; el && depth < 6 && el !== document.body; depth++, el = el.parentElement) {
      const popup = el.getAttribute('aria-haspopup');
      if ((popup && popup !== 'false') || (el.hasAttribute('aria-expanded') && el.matches('a, button, [role="menuitem"], [role="button"], [role="link"], li'))) {
        return { el, scope: el.tagName === 'LI' ? el : el.closest('li') ?? el, at: Date.now() };
      }
      // Menús fets amb CSS: un <li> que conté una altra llista desplegable (no les llistes niades normals ni els arbres)
      const sub = el.tagName === 'LI' ? el.querySelector(':scope > ul, :scope > ol, :scope > [role="menu"]') : null;
      if (sub && ['absolute', 'fixed'].includes(getComputedStyle(sub).position)) {
        const named = el.querySelector(':scope > a, :scope > button, :scope > span, :scope > [role="menuitem"]') ?? el;
        return { el: named, scope: el, at: Date.now() };
      }
    }
    return null;
  }

  function onPointerOver(e: PointerEvent): void {
    if (paused() || ours(e) || e.pointerType !== 'mouse') return;
    const deep = e.composedPath()[0];
    if (!(deep instanceof Element)) return;
    const h = menuOpener(deep);
    if (!h || hovers.some((x) => x.el === h.el)) return;
    hovers.push(h);
    if (hovers.length > 8) hovers.shift();
  }

  /** Passos «Passa el ratolí per sobre de...» per als menús que contenen l'element on s'actua. */
  function hoverSteps(next: Omit<Step, 'shot' | 'at'>): Array<Omit<Step, 'shot' | 'at'>> {
    const list = hovers;
    hovers = [];
    const target = next.kind === 'capture' ? null : lastDown && Date.now() - lastDown.at < 1500 ? lastDown.el : document.activeElement;
    if (!target || next.kind === 'capture') return [];
    const menuOf = (h: Hover) => {
      const id = h.el.getAttribute('aria-controls') || h.el.getAttribute('aria-owns');
      return id ? document.getElementById(id) : null;
    };
    return list
      .filter((h) => {
        if (h.at < lastStepAt || !h.el.isConnected || h.el === target || h.el.contains(target)) return false;
        if (h.el.getAttribute('aria-expanded') === 'false') return false;
        if (h.scope !== h.el && h.scope.contains(target)) return true;
        if (menuOf(h)?.contains(target)) return true;
        // Menú que es mostra en una altra part de la pàgina: l'element que l'obre ha de seguir obert
        return h.el.getAttribute('aria-expanded') === 'true' && !!target.closest('[role="menu"], [role="menubar"], [role="listbox"]');
      })
      .map((h) => ({
        id: uid(),
        kind: 'hover' as const,
        target: targetOf(h.el),
        label: labelOf(h.el),
        box: boxOf(h.el),
        pageTitle: document.title,
        url: location.href,
        vw: window.innerWidth,
        vh: window.innerHeight,
      }));
  }

  function onPointerDown(e: PointerEvent): void {
    if (paused() || ours(e) || e.button !== 0 || !e.isPrimary) return;
    const deep = e.composedPath()[0];
    if (!(deep instanceof Element)) return;
    const el = actionable(deep);
    const now = Date.now();
    // Doble clic o clic repetit al mateix element: un sol pas
    if (lastDown && lastDown.el === el && now - lastDown.at < 700) return;
    lastDown = { el, at: now };
    if (pending && pending.el === el) return; // tornar a clicar el camp que s'està omplint
    flush();
    const step = base(el, e);
    if (step.target === 'checkbox' && !(el instanceof HTMLInputElement)) {
      // Caselles fetes amb role="checkbox": l'estat canviarà després del clic
      step.kind = el.getAttribute('aria-checked') === 'true' ? 'uncheck' : 'check';
    }
    if (isTextField(el)) pending = { id: step.id, el, key: fieldKey(el), typed: false, tentative: false };
    if (el instanceof HTMLSelectElement) pending = { id: step.id, el, key: fieldKey(el), typed: false, tentative: false };
    void emit(step);
  }

  function onFocusIn(e: FocusEvent): void {
    if (paused() || ours(e)) return;
    const el = e.composedPath()[0];
    if (!(el instanceof Element) || !isTextField(el)) return;
    if (pending?.el === el) return;
    if (lastDown && (lastDown.el === el || lastDown.el.contains(el)) && Date.now() - lastDown.at < 1500) return;
    // S'hi ha arribat amb el teclat: el pas només es conserva si s'hi escriu alguna cosa
    flush();
    const step = base(el);
    pending = { id: step.id, el, key: fieldKey(el), typed: false, tentative: true };
    void emit(step);
  }

  function onFocusOut(e: FocusEvent): void {
    const el = e.composedPath()[0];
    if (pending && el === pending.el && !(pending.el instanceof HTMLSelectElement)) flush();
  }

  function onInput(e: Event): void {
    if (paused() || ours(e)) return;
    const el = e.composedPath()[0];
    if (!(el instanceof Element) || !pending) return;
    if (pending.el !== el && !pending.el.contains(el)) return;
    if (!isTextField(pending.el)) return;
    pending.typed = true;
    pending.tentative = false;
    const allowed = state?.recordTyping && !isSensitive(pending.el) && (pending.el instanceof HTMLInputElement || pending.el instanceof HTMLTextAreaElement);
    if (allowed) {
      const v = (pending.el as HTMLInputElement).value.replace(/\s+/g, ' ').trim();
      pending.value = v.length > 80 ? '' : v;
    }
  }

  function onChange(e: Event): void {
    if (paused() || ours(e)) return;
    const el = e.composedPath()[0];
    if (el instanceof HTMLSelectElement) {
      const opt = el.selectedOptions[0];
      const value = (opt?.label || opt?.textContent || '').replace(/\s+/g, ' ').trim();
      if (pending?.el === el) {
        patch(pending.id, { kind: 'select', value });
        pending = null;
      } else {
        // Llista canviada amb el teclat
        void emit({ ...base(el), kind: 'select', value });
      }
      return;
    }
    if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
      const kind = el.type === 'radio' || el.checked ? 'check' : 'uncheck';
      // El pas del clic ja s'ha creat (sobre la casella o la seva etiqueta): se n'ajusta el tipus
      if (lastDown && Date.now() - lastDown.at < 1500 && (lastDown.el === el || lastDown.el.contains(el))) {
        patch(lastId, { kind, target: el.type === 'radio' ? 'radio' : 'checkbox' });
      } else {
        void emit({ ...base(el), kind });
      }
    }
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (paused() || ours(e) || e.isComposing) return;
    const el = e.composedPath()[0];
    if (!(el instanceof Element)) return;
    if (SCROLL_KEYS.includes(e.key) && !isTextField(el)) gestureAt = Date.now();
    if (e.key === 'Enter' && isTextField(el) && !(el instanceof HTMLTextAreaElement) && !(el as HTMLElement).isContentEditable) {
      // Escriure i prémer Retorn (per exemple, en un cercador): el pas de l'escriptura i el de la tecla
      if (pending && (pending.el === el || pending.el.contains(el))) {
        pending.typed = true;
        pending.tentative = false;
      }
      flush();
      void emit({ ...base(el), kind: 'key', key: 'Enter', box: undefined }, false);
      return;
    }
    if (e.key === 'Escape' && !isTextField(el)) {
      void emit({ ...base(el), kind: 'key', key: 'Escape', box: undefined, label: '' }, false);
      return;
    }
    // Botons i enllaços activats amb el teclat
    if ((e.key === 'Enter' || e.key === ' ') && !isTextField(el)) {
      const act = actionable(el);
      const t = targetOf(act);
      if (['button', 'link', 'tab', 'menu', 'option', 'checkbox', 'radio'].includes(t)) {
        flush();
        lastDown = { el: act, at: Date.now() };
        void emit(base(act));
      }
    }
  }

  // ─── Barra d'enregistrament ────────────────────────────────────────────────────────────

  function mountBar(): void {
    host = document.createElement('pasapas-bar');
    host.style.cssText = 'all: initial; position: fixed; z-index: 2147483647; left: 50%; bottom: 18px; transform: translateX(-50%);';
    shadow = host.attachShadow({ mode: 'closed' });
    shadow.innerHTML = `<style>${BAR_CSS}</style>
      <div class="bar" role="toolbar">
        <span class="grip" title="${esc(text.move)}">${SVG.grip}</span>
        <span class="dot"></span>
        <span class="state"></span>
        <span class="time">0:00</span>
        <span class="count"></span>
        <span class="sep"></span>
        <button class="ico" data-a="pause"></button>
        <button class="ico" data-a="capture" title="${esc(text.capture)}" aria-label="${esc(text.capture)}">${SVG.camera}</button>
        <button class="finish" data-a="finish">${SVG.check}<span>${esc(text.finish)}</span></button>
        <button class="ico" data-a="discard" title="${esc(text.discard)}" aria-label="${esc(text.discard)}">${SVG.trash}</button>
        <span class="ask" hidden><span>${esc(text.discardAsk)}</span><button data-a="yes" class="danger">${esc(text.yes)}</button><button data-a="no">${esc(text.no)}</button></span>
      </div>
      <div class="toast" aria-live="polite"></div>`;
    (document.body ?? document.documentElement).appendChild(host);
    shadow.querySelectorAll<HTMLButtonElement>('button[data-a]').forEach((b) => b.addEventListener('click', () => void action(b.dataset.a!)));
    dragBar();
    renderBar();
    timer = window.setInterval(renderTime, 500);
  }

  async function action(a: string): Promise<void> {
    const ask = shadow!.querySelector<HTMLElement>('.ask')!;
    switch (a) {
      case 'pause':
        flush();
        void send({ type: paused() ? 'pap:resume' : 'pap:pause' });
        break;
      case 'capture':
        flush();
        await emit({ id: uid(), kind: 'capture', pageTitle: document.title, url: location.href, vw: window.innerWidth, vh: window.innerHeight });
        break;
      case 'finish':
        flush();
        void send({ type: 'pap:finish' });
        break;
      case 'discard':
        ask.hidden = false;
        break;
      case 'no':
        ask.hidden = true;
        break;
      case 'yes':
        void send({ type: 'pap:discard' });
        break;
    }
  }

  function renderBar(pulse = false): void {
    if (!shadow || !state) return;
    const isPaused = state.pausedAt > 0;
    shadow.querySelector('.bar')!.classList.toggle('paused', isPaused);
    shadow.querySelector('.state')!.textContent = isPaused ? text.paused : text.recording;
    const n = state.steps;
    const count = shadow.querySelector<HTMLElement>('.count')!;
    count.textContent = (n === 1 ? text.step_one : text.step_other).replace('{n}', String(n));
    const pb = shadow.querySelector<HTMLButtonElement>('[data-a="pause"]')!;
    pb.innerHTML = isPaused ? SVG.play : SVG.pause;
    pb.title = isPaused ? text.resume : text.pause;
    pb.setAttribute('aria-label', pb.title);
    if (pulse) {
      count.classList.remove('pulse');
      void count.offsetWidth;
      count.classList.add('pulse');
      const t = shadow.querySelector<HTMLElement>('.toast')!;
      t.textContent = text.saved.replace('{n}', String(n));
    }
    renderTime();
  }

  function renderTime(): void {
    if (!shadow || !state) return;
    const now = state.pausedAt > 0 ? state.pausedAt : Date.now();
    const s = Math.max(0, Math.floor((now - state.startedAt - state.pausedMs) / 1000));
    shadow.querySelector('.time')!.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function hideBar(hidden: boolean): void {
    if (host) host.style.visibility = hidden ? 'hidden' : 'visible';
  }

  function dragBar(): void {
    const grip = shadow!.querySelector<HTMLElement>('.grip')!;
    grip.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const r = host!.getBoundingClientRect();
      const dx = e.clientX - r.left;
      const dy = e.clientY - r.top;
      grip.setPointerCapture(e.pointerId);
      const move = (ev: PointerEvent) => {
        const x = Math.min(Math.max(4, ev.clientX - dx), window.innerWidth - r.width - 4);
        const y = Math.min(Math.max(4, ev.clientY - dy), window.innerHeight - r.height - 4);
        host!.style.left = `${x}px`;
        host!.style.top = `${y}px`;
        host!.style.bottom = 'auto';
        host!.style.transform = 'none';
      };
      const up = () => {
        grip.removeEventListener('pointermove', move);
        grip.removeEventListener('pointerup', up);
      };
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
    });
  }
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const svg = (d: string, fill = false) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

const SVG = {
  grip: svg('<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>'),
  pause: svg('<rect x="6.5" y="5" width="3.5" height="14" rx="1"/><rect x="14" y="5" width="3.5" height="14" rx="1"/>', true),
  play: svg('<path d="M7 4.5v15l12.5-7.5z"/>', true),
  camera: svg('<path d="M4 8.5a2 2 0 0 1 2-2h2l1.5-2h5l1.5 2h2a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/>'),
  check: svg('<path d="M20 6L9 17l-5-5"/>'),
  trash: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>'),
};

const BAR_CSS = `
:host { all: initial; }
.bar { display: flex; align-items: center; gap: 8px; height: 46px; padding: 0 7px 0 4px; border-radius: 999px;
  background: #18122b; color: #fff; font: 600 13.5px/1 Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  box-shadow: 0 10px 30px rgba(15, 10, 40, .35), 0 0 0 1px rgba(255, 255, 255, .08) inset; user-select: none; white-space: nowrap; }
.grip { display: grid; place-items: center; width: 22px; height: 34px; color: #8b84a8; cursor: grab; }
.grip:active { cursor: grabbing; }
.dot { width: 10px; height: 10px; border-radius: 50%; background: #f43f5e; box-shadow: 0 0 0 0 rgba(244, 63, 94, .6); animation: rec 1.6s infinite; }
.paused .dot { background: #fbbf24; animation: none; }
@keyframes rec { 0% { box-shadow: 0 0 0 0 rgba(244, 63, 94, .55); } 70% { box-shadow: 0 0 0 8px rgba(244, 63, 94, 0); } 100% { box-shadow: 0 0 0 0 rgba(244, 63, 94, 0); } }
.state { color: #fff; }
.time { color: #c4bfdc; font-variant-numeric: tabular-nums; min-width: 34px; }
.count { color: #ddd6fe; background: rgba(167, 139, 250, .18); padding: 5px 9px; border-radius: 999px; font-size: 12.5px; }
.count.pulse { animation: pulse .5s ease-out; }
@keyframes pulse { 0% { background: rgba(167, 139, 250, .65); transform: scale(1.12); } 100% { background: rgba(167, 139, 250, .18); transform: scale(1); } }
.sep { width: 1px; height: 22px; background: rgba(255, 255, 255, .14); margin: 0 2px; }
button { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; border-radius: 999px; font: inherit; color: inherit; }
button:focus-visible { outline: 2px solid #c4b5fd; outline-offset: 2px; }
.ico { width: 34px; height: 34px; color: #e4e0f5; }
.ico:hover { background: rgba(255, 255, 255, .12); }
.finish { height: 34px; padding: 0 14px 0 11px; background: #7c3aed; color: #fff; }
.finish:hover { background: #6d28d9; }
.ask { display: inline-flex; align-items: center; gap: 6px; padding-left: 4px; }
.ask[hidden] { display: none; }
.ask button { height: 30px; padding: 0 12px; background: rgba(255, 255, 255, .14); }
.ask button.danger { background: #e11d48; }
.toast { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
`;
