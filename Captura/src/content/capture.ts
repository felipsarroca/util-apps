// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Motor de captura que s'injecta a la pàgina (només quan l'usuari ho demana, gràcies al permís activeTab).
 *
 * El script dirigeix la captura: desplaça la pàgina (o el panell), amaga el que es repetiria,
 * recull el text visible, els enllaços i les pistes de paginació, i a cada pas demana al
 * Service Worker que faci la presa de pantalla (chrome.tabs.captureVisibleTab).
 *
 * Modes:
 *   page    tota la pàgina; si la pàgina no té desplaçament però sí un panell gran (ChatGPT, Gemini...), aquest panell
 *   panel   l'usuari tria un panell amb desplaçament propi
 *   visible la part visible
 *   region  l'usuari arrossega per triar una zona (pot ser més alta que la finestra)
 *   tidy    l'usuari treu elements de la pàgina i després es captura tota la pàgina
 */
import type { CaptureMeta, CaptureMode, Hints, LinkBox, Rect, Shot, Word } from '../shared/types';
import { uiText } from './uiText';

declare global {
  interface Window {
    __capturaLoaded?: boolean;
  }
}

interface StartMsg {
  type: 'captura:start';
  jobId: string;
  mode: CaptureMode;
  lang: string;
  preload: boolean;
  hideFixed: boolean;
  /** Compte enrere abans de començar (segons). */
  delay?: number;
}

const MAX_HEIGHT = 50000; // px CSS
const MAX_WIDTH = 8000;
const MAX_WORDS = 80000;
const ATTR_HIDE = 'data-captura-hide';
const ATTR_UI = 'data-captura-ui';
const ATTR_SCROLLER = 'data-captura-scroller';
const ATTR_TIDY = 'data-captura-tidy';

let running = false;
let cancelled = false;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const frames = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

if (!window.__capturaLoaded) {
  window.__capturaLoaded = true;
  chrome.runtime.onMessage.addListener((msg: { type?: string }, _sender, sendResponse) => {
    if (msg?.type === 'captura:start') {
      if (running) {
        sendResponse({ ok: false, error: 'busy' });
        return;
      }
      sendResponse({ ok: true });
      void run(msg as StartMsg);
    } else if (msg?.type === 'captura:cancel') {
      cancelled = true;
      sendResponse({ ok: true });
    } else if (msg?.type === 'captura:ping') {
      sendResponse({ ok: true, running });
    }
  });
}

// ─── Scroller: la finestra o un element amb desplaçament propi ──────────────────────────────

interface Scroller {
  el: Element | null;
  /** Rectangle visible de l'àrea que es desplaça, en coordenades de finestra. */
  view(): Rect;
  scrollTo(x: number, y: number): void;
  pos(): { x: number; y: number };
  size(): { w: number; h: number };
}

function windowScroller(): Scroller {
  const root = document.scrollingElement || document.documentElement;
  return {
    el: null,
    view: () => ({ x: 0, y: 0, w: document.documentElement.clientWidth || window.innerWidth, h: window.innerHeight }),
    scrollTo: (x, y) => window.scrollTo({ left: x, top: y, behavior: 'instant' as ScrollBehavior }),
    pos: () => ({ x: window.scrollX, y: window.scrollY }),
    size: () => ({
      w: Math.max(root.scrollWidth, document.body?.scrollWidth ?? 0),
      h: Math.max(root.scrollHeight, document.body?.scrollHeight ?? 0, document.documentElement.scrollHeight),
    }),
  };
}

function elementScroller(el: Element): Scroller {
  return {
    el,
    view: () => {
      const r = el.getBoundingClientRect();
      const x = r.left + el.clientLeft;
      const y = r.top + el.clientTop;
      return intersect({ x, y, w: el.clientWidth, h: el.clientHeight }, { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight });
    },
    scrollTo: (x, y) => {
      el.scrollLeft = x;
      el.scrollTop = y;
    },
    pos: () => ({ x: el.scrollLeft, y: el.scrollTop }),
    size: () => ({ w: el.scrollWidth, h: el.scrollHeight }),
  };
}

function intersect(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const r = Math.min(a.x + a.w, b.x + b.w);
  const btm = Math.min(a.y + a.h, b.y + b.h);
  return { x, y, w: Math.max(0, r - x), h: Math.max(0, btm - y) };
}

function isScrollable(el: Element): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.scrollHeight <= el.clientHeight + 4 || el.clientHeight < 80) return false;
  const oy = getComputedStyle(el).overflowY;
  return oy === 'auto' || oy === 'scroll' || oy === 'overlay';
}

/** Panells amb desplaçament propi, ordenats de més gran a més petit. */
function findScrollPanels(minArea = 150 * 100): HTMLElement[] {
  const out: HTMLElement[] = [];
  const all = document.body ? document.body.querySelectorAll<HTMLElement>('*') : [];
  for (const el of all) {
    if (el.closest(`[${ATTR_UI}]`)) continue;
    if (el.clientHeight < 80 || el.scrollHeight <= el.clientHeight + 4) continue;
    if (!isScrollable(el)) continue;
    const r = el.getBoundingClientRect();
    const vis = intersect({ x: r.left, y: r.top, w: r.width, h: r.height }, { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight });
    if (vis.w * vis.h < minArea) continue;
    out.push(el);
  }
  const area = (e: HTMLElement) => {
    const r = e.getBoundingClientRect();
    return r.width * r.height;
  };
  return out.sort((a, b) => area(b) - area(a));
}

function pageIsScrollable(): boolean {
  const s = windowScroller();
  const root = document.scrollingElement || document.documentElement;
  const oy = getComputedStyle(root).overflowY;
  const by = document.body ? getComputedStyle(document.body).overflowY : 'visible';
  if (oy === 'hidden' && (by === 'hidden' || by === 'visible')) return false;
  return s.size().h > window.innerHeight + 8;
}

// ─── Estils temporals ───────────────────────────────────────────────────────────────────────

let styleEl: HTMLStyleElement | null = null;

function addTempStyle(): void {
  styleEl = document.createElement('style');
  styleEl.setAttribute(ATTR_UI, '');
  styleEl.textContent = `
    html, body { scroll-behavior: auto !important; }
    html { scrollbar-width: none !important; }
    html::-webkit-scrollbar, body::-webkit-scrollbar { display: none !important; width: 0 !important; height: 0 !important; }
    [${ATTR_SCROLLER}] { scroll-behavior: auto !important; scrollbar-width: none !important; }
    [${ATTR_SCROLLER}]::-webkit-scrollbar { display: none !important; width: 0 !important; height: 0 !important; }
    [${ATTR_HIDE}] { visibility: hidden !important; opacity: 0 !important; transition: none !important; animation: none !important; }
    [${ATTR_TIDY}] { display: none !important; }
    *, *::before, *::after { caret-color: transparent !important; }
  `;
  (document.head || document.documentElement).appendChild(styleEl);
}

function cleanupDom(): void {
  styleEl?.remove();
  styleEl = null;
  document.querySelectorAll(`[${ATTR_HIDE}]`).forEach((e) => e.removeAttribute(ATTR_HIDE));
  document.querySelectorAll(`[${ATTR_SCROLLER}]`).forEach((e) => e.removeAttribute(ATTR_SCROLLER));
  document.querySelectorAll(`[${ATTR_TIDY}]`).forEach((e) => e.removeAttribute(ATTR_TIDY));
  document.querySelectorAll(`[${ATTR_UI}]`).forEach((e) => e.remove());
}

// ─── Elements fixos (capçaleres, bàners, botons flotants) ───────────────────────────────────

interface FixedSets {
  top: Element[];
  bottom: Element[];
}

function findFixed(scope: Scroller): FixedSets {
  const top: Element[] = [];
  const bottom: Element[] = [];
  const view = scope.view();
  const root = scope.el ?? document.body;
  if (!root) return { top, bottom };
  const candidates = scope.el ? [...scope.el.querySelectorAll('*'), ...document.body.querySelectorAll('*')] : [...root.querySelectorAll('*')];
  const seen = new Set<Element>();
  for (const el of candidates) {
    if (seen.has(el)) continue;
    seen.add(el);
    if (el.closest(`[${ATTR_UI}]`)) continue;
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    // No amaguem mai un element que conté el panell que capturem.
    if (scope.el && el.contains(scope.el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const vis = intersect({ x: r.left, y: r.top, w: r.width, h: r.height }, view);
    if (vis.w * vis.h <= 0) continue;
    // Un element fix que ocupa gairebé tota la vista és l'estructura de la pàgina, no una capçalera.
    if (r.height > view.h * 0.7 && r.width > view.w * 0.5) continue;
    // Els fixos d'una altra part de la pàgina no afecten un panell.
    if (scope.el && !scope.el.contains(el) && cs.position !== 'fixed') continue;
    const cy = r.top + r.height / 2;
    if (cy < view.y + view.h / 2) top.push(el);
    else bottom.push(el);
  }
  return { top, bottom };
}

function setHidden(list: Element[], hidden: boolean): void {
  for (const el of list) {
    if (hidden) el.setAttribute(ATTR_HIDE, '');
    else el.removeAttribute(ATTR_HIDE);
  }
}

// ─── Càrrega prèvia (imatges que només apareixen en desplaçar) ──────────────────────────────

function eagerImages(): void {
  document.querySelectorAll('img[loading="lazy"]').forEach((img) => ((img as HTMLImageElement).loading = 'eager'));
}

async function waitImagesInView(view: Rect, maxMs = 1200): Promise<void> {
  const t0 = performance.now();
  const imgs = [...document.images].filter((img) => {
    if (img.complete) return false;
    const r = img.getBoundingClientRect();
    return r.bottom > view.y && r.top < view.y + view.h && r.width > 0;
  });
  for (const img of imgs) {
    const left = maxMs - (performance.now() - t0);
    if (left <= 0) break;
    await Promise.race([img.decode().catch(() => undefined), sleep(left)]);
  }
}

async function preloadPass(s: Scroller, limitH: number): Promise<void> {
  const start = s.pos();
  const view = s.view();
  let y = 0;
  const step = Math.max(200, view.h * 0.9);
  const t0 = performance.now();
  while (!cancelled && y < Math.min(s.size().h, limitH) && performance.now() - t0 < 12000) {
    y += step;
    s.scrollTo(start.x, y);
    await sleep(90);
  }
  s.scrollTo(start.x, 0);
  await sleep(350);
}

// ─── Recollida de text, enllaços i pistes ───────────────────────────────────────────────────

interface Collector {
  words: Word[];
  links: LinkBox[];
  hints: Hints;
  media: Rect[];
  seenEls: WeakSet<Element>;
  seenLinks: WeakSet<Element>;
  hiddenCache: WeakMap<Element, boolean>;
  wordsFull: boolean;
}

function elementHidden(c: Collector, el: Element): boolean {
  const cached = c.hiddenCache.get(el);
  if (cached !== undefined) return cached;
  let hidden = false;
  if (el.closest(`[${ATTR_HIDE}],[${ATTR_UI}],[${ATTR_TIDY}]`)) hidden = true;
  else {
    const cs = getComputedStyle(el);
    hidden = cs.visibility === 'hidden' || cs.opacity === '0' || cs.display === 'none';
  }
  c.hiddenCache.set(el, hidden);
  return hidden;
}

const SKIP_TEXT = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'TEXTAREA', 'OPTION']);

/**
 * Recull el que és visible dins de `fresh` (coordenades de finestra), és a dir, la part nova d'aquesta presa.
 * `map` converteix coordenades de finestra a coordenades de la imatge final.
 */
function collect(c: Collector, root: Element, fresh: Rect, map: (x: number, y: number) => { x: number; y: number }): void {
  if (fresh.w <= 0 || fresh.h <= 0) return;
  const inFresh = (cx: number, cy: number) => cx >= fresh.x && cx < fresh.x + fresh.w && cy >= fresh.y && cy < fresh.y + fresh.h;
  const touches = (r: DOMRect) => r.bottom > fresh.y && r.top < fresh.y + fresh.h && r.right > fresh.x && r.left < fresh.x + fresh.w;

  // Paraules
  if (!c.wordsFull) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let node: Node | null;
    while ((node = walker.nextNode())) {
      const text = node.nodeValue;
      if (!text || !text.trim()) continue;
      const parent = node.parentElement;
      if (!parent || SKIP_TEXT.has(parent.tagName)) continue;
      range.selectNodeContents(node);
      const whole = range.getBoundingClientRect();
      if (whole.width === 0 && whole.height === 0) continue;
      if (!touches(whole)) continue;
      if (elementHidden(c, parent)) continue;
      const re = /\S+/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(text))) {
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        const rects = range.getClientRects();
        const r = rects.length ? rects[0] : range.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        if (!inFresh(r.left + r.width / 2, r.top + r.height / 2)) continue;
        const p = map(r.left, r.top);
        c.words.push({ x: round1(p.x), y: round1(p.y), w: round1(r.width), h: round1(r.height), t: m[0] });
        if (c.words.length >= MAX_WORDS) {
          c.wordsFull = true;
          break;
        }
      }
      if (c.wordsFull) break;
    }
    range.detach?.();
  }

  // Enllaços
  if (c.links.length < 3000) {
    for (const a of root.querySelectorAll<HTMLAnchorElement>('a[href]')) {
      if (c.seenLinks.has(a)) continue;
      const href = a.href;
      if (!/^(https?:|mailto:)/i.test(href)) continue;
      const rects = a.getClientRects();
      let used = false;
      for (const r of rects) {
        if (r.width < 2 || r.height < 2) continue;
        if (!inFresh(r.left + r.width / 2, r.top + r.height / 2)) continue;
        if (elementHidden(c, a)) break;
        const p = map(r.left, r.top);
        c.links.push({ x: round1(p.x), y: round1(p.y), w: round1(r.width), h: round1(r.height), href });
        used = true;
      }
      if (used) c.seenLinks.add(a);
    }
  }

  // Blocs que no s'han de tallar i títols
  const sel = 'img, svg, video, canvas, picture, iframe, figure, tr, pre, h1, h2, h3, h4, h5, h6, [role="heading"], li, blockquote, math';
  for (const el of root.querySelectorAll(sel)) {
    if (c.seenEls.has(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    if (!touches(r)) continue;
    // Només quan el començament de l'element és en aquesta presa
    if (!(r.top >= fresh.y - 1 && r.top < fresh.y + fresh.h)) continue;
    if (elementHidden(c, el)) continue;
    c.seenEls.add(el);
    const top = map(0, r.top).y;
    const bottom = map(0, r.bottom).y;
    if (/^(IMG|VIDEO|CANVAS|PICTURE|IFRAME)$/.test(el.tagName) && r.width >= 24 && r.height >= 24 && c.media.length < 2000) {
      const p = map(r.left, r.top);
      c.media.push({ x: round1(p.x), y: round1(p.y), w: round1(r.width), h: round1(r.height) });
    }
    const isHead = /^H[1-6]$/.test(el.tagName) || el.getAttribute('role') === 'heading';
    if (isHead) c.hints.heads.push([round1(top), round1(bottom)]);
    else if (el.tagName !== 'LI' || r.height < 400) c.hints.blocks.push([round1(top), round1(bottom)]);
  }
}

const round1 = (n: number) => Math.round(n * 10) / 10;

// ─── Interfície dins de la pàgina (selector de panell, zona i neteja) ───────────────────────

function makeHost(): { host: HTMLElement; shadow: ShadowRoot } {
  const host = document.createElement('div');
  host.setAttribute(ATTR_UI, '');
  host.style.cssText = 'all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
    .bar { position: fixed; top: 14px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; align-items: center;
      background: #0f172a; color: #fff; padding: 8px 10px 8px 14px; border-radius: 12px; font-size: 14px; line-height: 1.3;
      box-shadow: 0 10px 30px rgba(15,23,42,.35); pointer-events: auto; max-width: calc(100vw - 24px); }
    .bar .msg { margin-right: 6px; }
    .bar button { border: 0; border-radius: 8px; padding: 7px 12px; font-size: 13px; font-weight: 600; cursor: pointer; background: #334155; color: #fff; }
    .bar button.primary { background: #14b8a6; color: #042f2e; }
    .bar button:hover { filter: brightness(1.1); }
    .bar button:disabled { opacity: .45; cursor: default; }
    .panel { position: fixed; border: 2px dashed #14b8a6; background: rgba(20,184,166,.06); border-radius: 6px; pointer-events: auto; cursor: pointer; transition: background .12s; }
    .panel:hover { background: rgba(20,184,166,.16); }
    .panel.on { border: 3px solid #0d9488; background: rgba(20,184,166,.26); }
    .panel span { position: absolute; top: 6px; left: 6px; display: flex; align-items: center; gap: 6px; background: #fff; color: #042f2e; border: 1px solid #14b8a6;
      font-weight: 700; font-size: 13px; padding: 3px 10px 3px 6px; border-radius: 999px; box-shadow: 0 2px 6px rgba(15,23,42,.18); white-space: nowrap; }
    .panel span.r { left: auto; right: 6px; }
    .panel span::before { content: ''; width: 14px; height: 14px; border: 2px solid #0d9488; border-radius: 4px; background: #fff; box-sizing: border-box;
      display: inline-flex; align-items: center; justify-content: center; font-size: 11px; line-height: 1; color: #fff; }
    .panel.on span { background: #0d9488; color: #fff; border-color: #0d9488; }
    .panel.on span::before { content: '✓'; background: #fff; color: #0d9488; border-color: #fff; }
    .shade { position: fixed; inset: 0; background: rgba(15,23,42,.35); pointer-events: auto; cursor: crosshair; }
    .sel { position: fixed; border: 2px solid #14b8a6; background: rgba(20,184,166,.08); box-shadow: 0 0 0 9999px rgba(15,23,42,.35); pointer-events: none; }
    .sel b { position: absolute; right: 0; bottom: -26px; background: #0f172a; color: #fff; font-size: 12px; padding: 3px 8px; border-radius: 6px; font-weight: 600; white-space: nowrap; }
    .hover { position: fixed; border: 2px solid #f43f5e; background: rgba(244,63,94,.12); pointer-events: none; border-radius: 3px; }
  `;
  shadow.appendChild(style);
  (document.documentElement || document.body).appendChild(host);
  return { host, shadow };
}

function bar(shadow: ShadowRoot, message: string, buttons: Array<{ label: string; primary?: boolean; onClick: () => void }>): HTMLElement {
  const b = document.createElement('div');
  b.className = 'bar';
  const m = document.createElement('span');
  m.className = 'msg';
  m.textContent = message;
  b.appendChild(m);
  for (const def of buttons) {
    const btn = document.createElement('button');
    btn.textContent = def.label;
    if (def.primary) btn.className = 'primary';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      def.onClick();
    });
    b.appendChild(btn);
  }
  shadow.appendChild(b);
  return b;
}

type PanelKind = 0 | 1 | 2 | 3 | 4 | 5; // capçalera, menú, lateral, contingut, peu, panell

function landmarkKind(el: Element): PanelKind | null {
  const tag = el.tagName.toLowerCase();
  const role = el.getAttribute('role');
  if (tag === 'header' || role === 'banner') return 0;
  if (tag === 'nav' || role === 'navigation') return 1;
  if (tag === 'aside' || role === 'complementary') return 2;
  if (tag === 'main' || role === 'main') return 3;
  if (tag === 'footer' || role === 'contentinfo') return 4;
  return null;
}

/** Parts de la pàgina que es poden triar: panells amb desplaçament propi i zones marcades (capçalera, menú, peu...). */
function findPickables(): Array<{ el: HTMLElement; kind: PanelKind }> {
  const out: Array<{ el: HTMLElement; kind: PanelKind }> = [];
  const add = (el: HTMLElement, kind: PanelKind) => {
    const r = el.getBoundingClientRect();
    const same = out.some((o) => {
      const q = o.el.getBoundingClientRect();
      return Math.abs(q.left - r.left) <= 6 && Math.abs(q.top - r.top) <= 6 && Math.abs(q.right - r.right) <= 6 && Math.abs(q.bottom - r.bottom) <= 6;
    });
    if (!same) out.push({ el, kind });
  };
  for (const el of findScrollPanels(80 * 60)) {
    const host = el.closest('header,nav,aside,main,footer,[role=banner],[role=navigation],[role=complementary],[role=main],[role=contentinfo]');
    const k = host ? landmarkKind(host) : null;
    add(el, k ?? 5);
  }
  const marks = document.body ? document.body.querySelectorAll<HTMLElement>('header,nav,aside,main,footer,[role=banner],[role=navigation],[role=complementary],[role=main],[role=contentinfo]') : [];
  for (const el of marks) {
    if (el.closest(`[${ATTR_UI}]`)) continue;
    const kind = landmarkKind(el);
    if (kind === null) continue;
    // Capçaleres i peus d'un article, o menús dins de la capçalera: formen part d'una altra zona
    const parent = el.parentElement?.closest('article,section,header,footer,nav,aside,main,[role=banner],[role=contentinfo]');
    if (parent && (kind === 0 || kind === 4 || kind === 1)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 28 || r.width * r.height < 6000) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    add(el, kind);
  }
  return out.slice(0, 16);
}

/** L'usuari marca un o més panells. Retorna null si cancel·la. */
function pickPanels(lang: string): Promise<HTMLElement[] | null> {
  const L = uiText(lang);
  return new Promise((resolve) => {
    const items = findPickables();
    const { host, shadow } = makeHost();
    const chosen = new Set<HTMLElement>();
    const order = () => [...chosen].sort((p, q) => {
      const a = p.getBoundingClientRect();
      const b = q.getBoundingClientRect();
      return Math.abs(a.top - b.top) > 4 ? a.top - b.top : a.left - b.left;
    });
    const finish = (list: HTMLElement[] | null) => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      host.remove();
      resolve(list);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish(null);
      } else if (e.key === 'Enter' && chosen.size) {
        e.preventDefault();
        finish(order());
      }
    };
    window.addEventListener('keydown', onKey, true);
    if (items.length === 0) {
      bar(shadow, L.noPanels, [{ label: L.close, onClick: () => finish(null) }]);
      return;
    }
    const area = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return r.width * r.height;
    };
    // Primer els grans, perquè els petits quedin per sobre
    const boxes = [...items].sort((p, q) => area(q.el) - area(p.el)).map(({ el, kind }) => {
      const box = document.createElement('div');
      box.className = 'panel';
      box.setAttribute('role', 'checkbox');
      const tag = document.createElement('span');
      tag.textContent = L.kinds[kind];
      box.appendChild(tag);
      box.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (chosen.has(el)) chosen.delete(el);
        else {
          // Un panell i el que el conté no es poden triar alhora: sortirien repetits
          for (const c of [...chosen]) if (c.contains(el) || el.contains(c)) chosen.delete(c);
          chosen.add(el);
        }
        refresh();
      });
      shadow.appendChild(box);
      return { el, box, tag };
    });
    function place(): void {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const labels: Array<{ x: number; y: number }> = [];
      for (const { el, box, tag } of boxes) {
        const r = el.getBoundingClientRect();
        const v = intersect({ x: r.left, y: r.top, w: r.width, h: r.height }, { x: 0, y: 0, w: vw, h: vh });
        if (v.w < 8 || v.h < 8) {
          box.style.display = 'none';
          continue;
        }
        box.style.cssText = `left:${v.x}px;top:${v.y}px;width:${v.w}px;height:${v.h}px;`;
        // Si una altra etiqueta ja ocupa la cantonada, aquesta va a la dreta
        const clash = labels.some((l) => Math.abs(l.x - v.x) < 140 && Math.abs(l.y - v.y) < 30) || v.x + 160 > vw;
        tag.classList.toggle('r', clash);
        labels.push({ x: clash ? v.x + v.w - 140 : v.x, y: v.y });
      }
    }
    const b = bar(shadow, L.pickPanel, [
      { label: L.captureN.replace('{n}', '0'), primary: true, onClick: () => chosen.size && finish(order()) },
      { label: L.cancel, onClick: () => finish(null) },
    ]);
    const go = b.querySelector<HTMLButtonElement>('button.primary')!;
    function refresh(): void {
      for (const { el, box } of boxes) {
        box.classList.toggle('on', chosen.has(el));
        box.setAttribute('aria-checked', String(chosen.has(el)));
      }
      go.textContent = L.captureN.replace('{n}', String(chosen.size));
      go.disabled = chosen.size === 0;
    }
    place();
    refresh();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
  });
}

/** L'usuari arrossega per triar una zona. Coordenades del document. */
function pickRegion(lang: string): Promise<Rect | null> {
  const L = uiText(lang);
  return new Promise((resolve) => {
    const { host, shadow } = makeHost();
    const shade = document.createElement('div');
    shade.className = 'shade';
    shadow.appendChild(shade);
    const info = bar(shadow, L.pickRegion, [{ label: L.cancel, onClick: () => finish(null) }]);
    let start: { x: number; y: number } | null = null; // coordenades del document
    let last: { cx: number; cy: number } = { cx: 0, cy: 0 };
    let sel: HTMLDivElement | null = null;
    let label: HTMLElement | null = null;
    let autoTimer = 0;

    const docPoint = (cx: number, cy: number) => ({ x: cx + window.scrollX, y: cy + window.scrollY });
    const current = (): Rect | null => {
      if (!start) return null;
      const p = docPoint(last.cx, last.cy);
      return { x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) };
    };
    const draw = () => {
      const r = current();
      if (!r || !sel || !label) return;
      sel.style.cssText = `left:${r.x - window.scrollX}px;top:${r.y - window.scrollY}px;width:${r.w}px;height:${r.h}px;`;
      label.textContent = `${Math.round(r.w)} × ${Math.round(r.h)}`;
    };
    const finish = (r: Rect | null) => {
      window.clearInterval(autoTimer);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', draw, true);
      host.remove();
      resolve(r);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', draw, true);

    shade.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      shade.setPointerCapture(e.pointerId);
      start = docPoint(e.clientX, e.clientY);
      last = { cx: e.clientX, cy: e.clientY };
      shade.style.background = 'transparent';
      info.style.display = 'none';
      sel = document.createElement('div');
      sel.className = 'sel';
      label = document.createElement('b');
      sel.appendChild(label);
      shadow.appendChild(sel);
      draw();
      // Desplaçament automàtic si s'arrossega a la vora de dalt o de baix
      autoTimer = window.setInterval(() => {
        const edge = 40;
        if (last.cy > window.innerHeight - edge) window.scrollBy({ top: 24, behavior: 'instant' as ScrollBehavior });
        else if (last.cy < edge) window.scrollBy({ top: -24, behavior: 'instant' as ScrollBehavior });
        else return;
        draw();
      }, 30);
    });
    shade.addEventListener('pointermove', (e) => {
      if (!start) return;
      last = { cx: e.clientX, cy: e.clientY };
      draw();
    });
    shade.addEventListener('pointerup', () => {
      const r = current();
      if (!r || r.w < 8 || r.h < 8) {
        finish(null);
        return;
      }
      finish(r);
    });
  });
}

/** L'usuari fa clic als elements que vol treure. Retorna false si cancel·la. */
function tidyPage(lang: string): Promise<boolean> {
  const L = uiText(lang);
  return new Promise((resolve) => {
    const { host, shadow } = makeHost();
    const tidyStyle = document.createElement('style');
    tidyStyle.setAttribute(ATTR_UI, '');
    tidyStyle.textContent = `[${ATTR_TIDY}] { display: none !important; }`;
    (document.head || document.documentElement).appendChild(tidyStyle);
    const hover = document.createElement('div');
    hover.className = 'hover';
    hover.style.display = 'none';
    shadow.appendChild(hover);
    const removed: Element[] = [];
    let target: Element | null = null;
    const b = bar(shadow, L.tidy, [
      { label: L.undo, onClick: () => { const el = removed.pop(); el?.removeAttribute(ATTR_TIDY); refresh(); } },
      { label: L.capture, primary: true, onClick: () => finish(true) },
      { label: L.cancel, onClick: () => finish(false) },
    ]);
    const undoBtn = b.querySelectorAll('button')[0] as HTMLButtonElement;
    const refresh = () => {
      undoBtn.disabled = removed.length === 0;
    };
    refresh();
    const onMove = (e: MouseEvent) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el || el === host || el === document.documentElement || el === document.body) {
        hover.style.display = 'none';
        target = null;
        return;
      }
      target = el;
      const r = el.getBoundingClientRect();
      hover.style.cssText = `display:block;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;`;
    };
    const onClick = (e: MouseEvent) => {
      if (e.composedPath().includes(host)) return;
      e.preventDefault();
      e.stopPropagation();
      if (target) {
        target.setAttribute(ATTR_TIDY, '');
        removed.push(target);
        hover.style.display = 'none';
        refresh();
      }
    };
    const block = (e: Event) => {
      if (e.composedPath().includes(host)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish(false);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        removed.pop()?.removeAttribute(ATTR_TIDY);
        refresh();
      }
    };
    const finish = (ok: boolean) => {
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('mousedown', block, true);
      window.removeEventListener('mouseup', block, true);
      window.removeEventListener('keydown', onKey, true);
      host.remove();
      if (!ok) removed.forEach((el) => el.removeAttribute(ATTR_TIDY));
      resolve(ok);
    };
    window.addEventListener('mousemove', onMove, true);
    window.addEventListener('click', onClick, true);
    window.addEventListener('mousedown', block, true);
    window.addEventListener('mouseup', block, true);
    window.addEventListener('keydown', onKey, true);
  });
}

// ─── Comunicació amb el Service Worker ──────────────────────────────────────────────────────

async function send<T = { ok: boolean; error?: string }>(msg: Record<string, unknown>): Promise<T> {
  return chrome.runtime.sendMessage(msg) as Promise<T>;
}

/**
 * Fa les preses d'una àrea (coordenades del contingut del scroller) i les col·loca a partir de la fila offsetY
 * de la imatge final. Capçaleres fixes només a la primera fila i peus fixos només a l'última.
 */
async function shootArea(
  scroller: Scroller,
  area: Rect,
  o: {
    jobId: string;
    col: Collector;
    shots: Shot[];
    counter: { index: number; total: number };
    hideFixed: boolean;
    offsetY: number;
    offsetX?: number;
    /** Element que es captura: els fixos que el contenen no s'amaguen mai. */
    keep?: Element;
    /** On es llegeix el text. */
    root?: Element;
    /** Cantonades arrodonides del panell: es deixen fora de les juntures entre preses. */
    trim?: { top: number; bottom: number };
  },
): Promise<{ height: number; truncated: boolean }> {
  const ox = o.offsetX ?? 0;
  const keep = (f: Element) => !(o.keep && f.contains(o.keep));
  const found = o.hideFixed ? findFixed(scroller) : { top: [], bottom: [] };
  const fixed = { top: found.top.filter(keep), bottom: found.bottom.filter(keep) };
  const root = o.root ?? scroller.el ?? document.body ?? document.documentElement;
  const vh0 = scroller.view().h;
  const tTop = o.trim && vh0 > 3 * (o.trim.top + o.trim.bottom) ? o.trim.top : 0;
  const tBottom = o.trim && vh0 > 3 * (o.trim.top + o.trim.bottom) ? o.trim.bottom : 0;
  let truncated = false;
  let coveredBottom = area.y;
  let rowIndex = 0;
  const fixedTopEls = fixed.top;
  const fixedBottomEls = fixed.bottom;
  while (coveredBottom < area.y + area.h - 0.5) {
    if (cancelled) throw new Error('cancelled');
    const isFirstRow = rowIndex === 0;
    let coveredRight = area.x;
    let rowBottom = coveredBottom;
    let colIndex = 0;
    while (coveredRight < area.x + area.w - 0.5) {
      if (cancelled) throw new Error('cancelled');
      scroller.scrollTo(coveredRight, Math.max(area.y, coveredBottom - (rowIndex > 0 ? tTop : 0)));
      await frames();
      const pos = scroller.pos();
      const view = scroller.view();
      const isLastRow = pos.y + view.h >= area.y + area.h - 0.5;
      // Capçaleres a dalt només a la primera presa; peus a baix només a l'última
      if (rowIndex === 1 && colIndex === 0 && o.hideFixed) {
        // Capçaleres que només es tornen fixes en desplaçar la pàgina
        const later = findFixed(scroller);
        for (const el of [...later.top, ...later.bottom]) {
          if (keep(el) && !fixedTopEls.includes(el) && !fixedBottomEls.includes(el)) fixedTopEls.push(el);
        }
      }
      setHidden(fixedTopEls, !isFirstRow);
      setHidden(fixedBottomEls, !isLastRow);
      if (colIndex > 0) setHidden([...fixedTopEls, ...fixedBottomEls], true);
      await frames();
      await sleep(60);
      await waitImagesInView(view);
      // Part nova d'aquesta presa (en coordenades del contingut)
      const top = Math.max(coveredBottom, pos.y + (pos.y > area.y + 0.5 ? tTop : 0), area.y);
      const bottom = Math.min(pos.y + view.h - (isLastRow ? 0 : tBottom), area.y + area.h);
      const left = Math.max(coveredRight, pos.x, area.x);
      const right = Math.min(pos.x + view.w, area.x + area.w);
      if (bottom - top < 0.5 || right - left < 0.5) break; // no es pot avançar més
      const crop: Rect = { x: view.x + (left - pos.x), y: view.y + (top - pos.y), w: right - left, h: bottom - top };
      const dest = { x: left - area.x + ox, y: top - area.y + o.offsetY };
      const map = (vx: number, vy: number) => ({ x: vx - view.x + pos.x - area.x + ox, y: vy - view.y + pos.y - area.y + o.offsetY });
      collect(o.col, root, crop, map);
      const index = o.counter.index;
      const res = await send<{ ok: boolean; error?: string }>({ type: 'captura:shoot', jobId: o.jobId, index, done: index, total: Math.max(o.counter.total, index + 1) });
      if (!res?.ok) throw new Error(res?.error || 'shoot-failed');
      o.shots.push({ index, crop, dest, viewportW: window.innerWidth });
      o.counter.index++;
      colIndex++;
      coveredRight = right;
      rowBottom = Math.max(rowBottom, bottom);
      if (o.counter.index > 400) break;
    }
    if (rowBottom <= coveredBottom + 0.5) break;
    coveredBottom = rowBottom;
    rowIndex++;
    if (o.counter.index > 400) {
      truncated = true;
      break;
    }
  }
  setHidden([...fixedTopEls, ...fixedBottomEls], false);
  return { height: Math.min(area.h, coveredBottom - area.y), truncated };
}

/** Una zona que no es mou: per als elements fixos a la finestra. */
function staticScroller(): Scroller {
  return {
    el: null,
    view: () => ({ x: 0, y: 0, w: document.documentElement.clientWidth || window.innerWidth, h: window.innerHeight }),
    scrollTo: () => undefined,
    pos: () => ({ x: 0, y: 0 }),
    size: () => ({ w: window.innerWidth, h: window.innerHeight }),
  };
}

/** Elements fixos o enganxats de tota la pàgina. */
function allFixed(): Element[] {
  const out: Element[] = [];
  for (const el of document.body ? document.body.querySelectorAll('*') : []) {
    if (el.closest(`[${ATTR_UI}]`)) continue;
    const pos = getComputedStyle(el).position;
    if (pos === 'fixed' || pos === 'sticky') out.push(el);
  }
  return out;
}

/**
 * Diversos panells: cadascun es desplega sencer i es col·loca com a la pàgina. Els que comparteixen alçada
 * (un menú i una llista) queden un al costat de l'altre; els altres, a sota.
 */
async function captureMulti(
  list: HTMLElement[],
  jobId: string,
  msg: StartMsg,
): Promise<{ shots: Shot[]; width: number; height: number; truncated: boolean; fills: Rect[]; col: Collector }> {
  const col = newCollector();
  const shots: Shot[] = [];
  const sx = window.scrollX;
  const sy = window.scrollY;
  const items = list.map((el) => {
    const r = el.getBoundingClientRect();
    const scroll = isScrollable(el);
    return {
      el,
      scroll,
      x: r.left + sx + (scroll ? el.clientLeft : 0),
      y: r.top + sy + (scroll ? el.clientTop : 0),
      w: scroll ? el.clientWidth : r.width,
      h: scroll ? el.scrollHeight : r.height,
      vh: scroll ? el.clientHeight : r.height,
      dx: 0,
      dy: 0,
    };
  });
  type Item = (typeof items)[number];
  // Files: panells que se superposen en vertical i no en horitzontal
  const rows: Array<{ top: number; bottom: number; items: Item[] }> = [];
  for (const it of [...items].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const row = rows.find((r) => it.y < r.bottom - 2 && it.y + it.vh > r.top + 2 && r.items.every((o) => it.x >= o.x + o.w - 2 || it.x + it.w <= o.x + 2));
    if (row) {
      row.items.push(it);
      row.top = Math.min(row.top, it.y);
      row.bottom = Math.max(row.bottom, it.y + it.vh);
    } else rows.push({ top: it.y, bottom: it.y + it.vh, items: [it] });
  }
  const minX = Math.min(...items.map((i) => i.x));
  let y = 0;
  let prevBottom: number | null = null;
  const fills: Rect[] = [];
  for (const row of rows) {
    if (prevBottom !== null && row.top - prevBottom > 2) y += 16;
    let rowH = 0;
    for (const it of row.items) {
      it.dx = Math.round(it.x - minX);
      it.dy = Math.round(y + (it.y - row.top));
      rowH = Math.max(rowH, it.dy - y + it.h);
    }
    // Els panells més curts de la fila s'allarguen amb el seu color de fons
    for (const it of row.items) {
      const gap = y + rowH - (it.dy + it.h);
      if (gap > 0.5 && row.items.length > 1) fills.push({ x: it.dx, y: it.dy + it.h, w: it.w, h: gap });
    }
    y += rowH;
    prevBottom = row.bottom;
  }
  let truncated = false;
  let height = Math.round(y);
  if (height > MAX_HEIGHT) {
    height = MAX_HEIGHT;
    truncated = true;
  }
  const width = Math.round(Math.max(...items.map((i) => i.dx + i.w)));
  const vh = window.innerHeight;
  const counter = { index: 0, total: items.reduce((n, i) => n + Math.max(1, Math.ceil(i.h / vh)), 0) };
  if (msg.preload) eagerImages();

  for (const it of items) {
    if (cancelled) throw new Error('cancelled');
    if (it.dy >= MAX_HEIGHT) continue;
    const el = it.el;
    // Amaguem els elements fixos que no formen part d'aquest panell (capçaleres flotants, xats d'ajuda...)
    const others = allFixed().filter((f) => !f.contains(el) && !el.contains(f));
    setHidden(others, true);
    let sc: Scroller;
    let area: Rect;
    let restore: (() => void) | null = null;
    if (it.scroll) {
      sc = elementScroller(el);
      el.setAttribute(ATTR_SCROLLER, '');
      const start = sc.pos();
      restore = () => sc.scrollTo(start.x, start.y);
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ block: 'nearest', behavior: 'instant' as ScrollBehavior });
      if (msg.preload && sc.size().h > sc.view().h + 8) {
        await send({ type: 'captura:phase', jobId, phase: 'loading' });
        await preloadPass(sc, MAX_HEIGHT);
      }
      area = { x: 0, y: 0, w: sc.view().w, h: sc.size().h };
    } else {
      let fixedPos = false;
      let anc: HTMLElement | null = null;
      for (let n: HTMLElement | null = el; n; n = n.parentElement) {
        if (getComputedStyle(n).position === 'fixed') fixedPos = true;
        if (n !== el && !anc && isScrollable(n)) anc = n;
      }
      sc = fixedPos ? staticScroller() : anc ? elementScroller(anc) : windowScroller();
      if (anc && !fixedPos) {
        anc.setAttribute(ATTR_SCROLLER, '');
        const start = sc.pos();
        restore = () => sc.scrollTo(start.x, start.y);
      }
      const r = el.getBoundingClientRect();
      const v = sc.view();
      const p = sc.pos();
      const size = sc.size();
      const x = Math.max(0, r.left - v.x + p.x);
      const top = Math.max(0, r.top - v.y + p.y);
      area = { x, y: top, w: Math.min(r.width, Math.max(1, size.w - x)), h: Math.min(r.height, Math.max(1, size.h - top)) };
      if (fixedPos) area = intersect(area, v);
    }
    area.h = Math.min(area.h, height - it.dy);
    area.w = Math.max(1, Math.round(area.w));
    area.h = Math.max(1, Math.round(area.h));
    await frames();
    const trim = it.scroll ? cornerRadii(el) : undefined;
    const res = await shootArea(sc, area, { jobId, col, shots, counter, hideFixed: msg.hideFixed, offsetX: it.dx, offsetY: it.dy, keep: el, root: el, trim });
    if (res.truncated) truncated = true;
    restore?.();
    setHidden(others, false);
    if (counter.index > 400) {
      truncated = true;
      break;
    }
  }
  if (shots.length === 0) throw new Error('empty');
  return { shots, width: Math.max(1, width), height: Math.max(1, height), truncated, fills, col };
}

/** Radi de les cantonades del panell (o del marc arrodonit que l'envolta), en px. */
function cornerRadii(el: Element): { top: number; bottom: number } {
  let top = 0;
  let bottom = 0;
  let node: Element | null = el;
  const r0 = el.getBoundingClientRect();
  for (let i = 0; i < 3 && node; i++, node = node.parentElement) {
    const r = node.getBoundingClientRect();
    // Només els marcs que tenen pràcticament la mateixa vora que el panell
    if (Math.abs(r.bottom - r0.bottom) > 24 && Math.abs(r.top - r0.top) > 24) continue;
    const cs = getComputedStyle(node);
    top = Math.max(top, parseFloat(cs.borderTopLeftRadius) || 0, parseFloat(cs.borderTopRightRadius) || 0);
    bottom = Math.max(bottom, parseFloat(cs.borderBottomLeftRadius) || 0, parseFloat(cs.borderBottomRightRadius) || 0);
  }
  return { top: Math.min(40, Math.ceil(top)), bottom: Math.min(40, Math.ceil(bottom)) };
}

function newCollector(): Collector {
  return {
    words: [],
    links: [],
    hints: { blocks: [], heads: [] },
    media: [],
    seenEls: new WeakSet(),
    seenLinks: new WeakSet(),
    hiddenCache: new WeakMap(),
    wordsFull: false,
  };
}

/**
 * Pàgina que no es desplaça però amb un panell gran que sí (Gmail, Outlook, Drive, xats...):
 * es captura la finestra sencera i el panell es desplega al seu lloc, de manera que la capçalera, el cercador
 * i els laterals hi surten una sola vegada. Els laterals que queden més curts s'omplen amb el seu color de fons.
 */
async function captureFramed(
  panel: Scroller,
  jobId: string,
  hideFixed: boolean,
): Promise<{ shots: Shot[]; width: number; height: number; truncated: boolean; fills: Rect[]; col: Collector }> {
  const col = newCollector();
  const body = document.body ?? document.documentElement;
  const vw = document.documentElement.clientWidth || window.innerWidth;
  const vh = window.innerHeight;
  panel.scrollTo(0, 0);
  await frames();
  const P = panel.view();
  const panelBottom = P.y + P.h;
  let extra = Math.max(0, panel.size().h - P.h);
  let truncated = false;
  if (vh + extra > MAX_HEIGHT) {
    extra = MAX_HEIGHT - vh;
    truncated = true;
  }
  // Capçaleres i peus enganxats dins del panell (p. ex. el quadre d'escriure d'un xat): només una vegada
  const fixed = hideFixed ? findFixed(panel) : { top: [], bottom: [] };
  const inPanel = (el: Element) => panel.el!.contains(el);
  const fixedTop = fixed.top.filter(inPanel);
  const fixedBottom = fixed.bottom.filter(inPanel);
  const total = 2 + Math.ceil(extra / Math.max(1, P.h));
  const shots: Shot[] = [];
  let index = 0;
  const shoot = async (crop: Rect, dest: { x: number; y: number }, map: (x: number, y: number) => { x: number; y: number }, root: Element) => {
    collect(col, root, crop, map);
    const res = await send<{ ok: boolean; error?: string }>({ type: 'captura:shoot', jobId, index, done: index, total });
    if (!res?.ok) throw new Error(res?.error || 'shoot-failed');
    shots.push({ index, crop, dest, viewportW: window.innerWidth });
    index++;
  };
  const settle = async (view: Rect) => {
    await frames();
    await sleep(60);
    await waitImagesInView(view);
  };

  // 1. Tot el que hi ha fins a baix del panell (capçalera, cercador, laterals i el principi del panell)
  setHidden(fixedTop, false);
  setHidden(fixedBottom, extra > 0.5);
  await settle({ x: 0, y: 0, w: vw, h: vh });
  await shoot({ x: 0, y: 0, w: vw, h: panelBottom }, { x: 0, y: 0 }, (x, y) => ({ x, y }), body);

  // 2. La resta del panell, desplegada a sota. Les cantonades arrodonides del panell es deixen fora de les juntures
  const { top: rTop, bottom: rBottom } = cornerRadii(panel.el!);
  const end = P.h + extra;
  let covered = extra > 0.5 ? Math.max(0, P.h - rBottom) : P.h;
  setHidden(fixedTop, true);
  while (covered < end - 0.5) {
    if (cancelled) throw new Error('cancelled');
    panel.scrollTo(0, Math.max(0, covered - rTop));
    await frames();
    const pos = panel.pos();
    const view = panel.view();
    const isLast = pos.y + view.h >= end - 0.5;
    setHidden(fixedBottom, !isLast);
    await settle(view);
    const top = Math.max(covered, pos.y + (pos.y > 0 ? rTop : 0));
    const bottom = Math.min(pos.y + view.h - (isLast ? 0 : rBottom), end);
    if (bottom - top < 0.5) break;
    const crop: Rect = { x: view.x, y: view.y + (top - pos.y), w: view.w, h: bottom - top };
    await shoot(crop, { x: view.x, y: P.y + top }, (vx, vy) => ({ x: vx, y: vy - view.y + pos.y + P.y }), panel.el!);
    covered = bottom;
    if (index > 400) {
      truncated = true;
      break;
    }
  }
  const grown = Math.max(0, covered - P.h);

  // 3. El que hi ha sota el panell (peus de pàgina, barres d'estat), al final
  if (vh - panelBottom > 0.5) {
    setHidden([...fixedTop, ...fixedBottom], false);
    await settle({ x: 0, y: panelBottom, w: vw, h: vh - panelBottom });
    await shoot({ x: 0, y: panelBottom, w: vw, h: vh - panelBottom }, { x: 0, y: panelBottom + grown }, (x, y) => ({ x, y: y + grown }), body);
  }
  setHidden([...fixedTop, ...fixedBottom], false);

  // Laterals que el panell desplegat ha deixat buits
  const fills: Rect[] = [];
  if (grown > 0.5) {
    if (P.x > 0.5) fills.push({ x: 0, y: panelBottom, w: P.x, h: grown });
    if (vw - (P.x + P.w) > 0.5) fills.push({ x: P.x + P.w, y: panelBottom, w: vw - (P.x + P.w), h: grown });
  }
  return { shots, width: vw, height: Math.round(vh + grown), truncated, fills, col };
}

/** Compte enrere discret a la cantonada; no intercepta el ratolí. Esc l'atura. */
function countdown(seconds: number, lang: string): Promise<boolean> {
  const L = uiText(lang);
  return new Promise((resolve) => {
    const { host, shadow } = makeHost();
    const pill = document.createElement('div');
    pill.className = 'count';
    shadow.appendChild(pill);
    const style = document.createElement('style');
    style.textContent = `.count { position: fixed; right: 16px; bottom: 16px; display: flex; align-items: center; gap: 10px; background: #0f172a; color: #fff;
      padding: 8px 14px 8px 8px; border-radius: 999px; font-size: 13px; font-weight: 600; box-shadow: 0 10px 30px rgba(15,23,42,.35); pointer-events: none; opacity: .94; }
      .count b { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: #14b8a6; color: #042f2e; font-size: 16px; }`;
    shadow.appendChild(style);
    let left = Math.max(1, Math.round(seconds));
    let timer = 0;
    const paint = () => (pill.innerHTML = `<b>${left}</b><span>${L.countdown.replace('{n}', String(left))}</span>`);
    const done = (ok: boolean) => {
      window.clearInterval(timer);
      window.removeEventListener('keydown', onKey, true);
      host.remove();
      // Es deixa desaparèixer el comptador abans de la primera presa
      void frames().then(() => resolve(ok && !cancelled));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') done(false);
    };
    window.addEventListener('keydown', onKey, true);
    paint();
    timer = window.setInterval(() => {
      left -= 1;
      if (cancelled) done(false);
      else if (left <= 0) done(true);
      else paint();
    }, 1000);
  });
}

// ─── Execució d'una captura ─────────────────────────────────────────────────────────────────

async function run(msg: StartMsg): Promise<void> {
  running = true;
  cancelled = false;
  const { jobId, mode } = msg;
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') cancelled = true;
  };
  let scroller: Scroller | null = null;
  /** «Tota la pàgina» en una aplicació (correu, xat...): la finestra sencera amb el panell principal desplegat. */
  let framed = false;
  /** Diversos panells triats (o un que no es desplaça): cadascun desplegat, col·locats com a la pàgina. */
  let multi: HTMLElement[] | null = null;
  let startPos = { x: window.scrollX, y: window.scrollY };
  let innerStart: { x: number; y: number } | null = null;
  try {
    // 1. Triar què es captura
    let region: Rect | null = null; // en coordenades del contingut del scroller
    if (mode === 'panel') {
      const list = await pickPanels(msg.lang);
      if (!list || list.length === 0) throw new Error('cancelled');
      if (list.length === 1 && isScrollable(list[0])) scroller = elementScroller(list[0]);
      else {
        multi = list;
        scroller = windowScroller();
      }
    } else if (mode === 'region') {
      region = await pickRegion(msg.lang);
      if (!region) throw new Error('cancelled');
      scroller = windowScroller();
    } else if (mode === 'tidy') {
      const ok = await tidyPage(msg.lang);
      if (!ok) throw new Error('cancelled');
    }
    if (!scroller) {
      if (mode === 'visible' || pageIsScrollable()) scroller = windowScroller();
      else {
        // La pàgina no es desplaça: si hi ha un panell gran (converses d'IA, correu...), capturem aquest panell.
        const panels = findScrollPanels();
        const big = panels.find((p) => {
          const r = p.getBoundingClientRect();
          return r.width * r.height > window.innerWidth * window.innerHeight * 0.25;
        });
        scroller = big ? elementScroller(big) : windowScroller();
        framed = !!big;
      }
    }
    if (msg.delay && msg.delay > 0) {
      // Temps per obrir un menú o fer aparèixer un avís abans de capturar
      const ok = await countdown(msg.delay, msg.lang);
      if (!ok) throw new Error('cancelled');
    }
    startPos = { x: window.scrollX, y: window.scrollY };
    if (scroller.el) innerStart = scroller.pos();

    await send({ type: 'captura:phase', jobId, phase: 'preparing' });
    window.addEventListener('keydown', onKey, true);
    await sleep(mode === 'panel' || mode === 'region' || mode === 'tidy' ? 120 : 0); // deixa desaparèixer la interfície
    addTempStyle();
    if (scroller.el) {
      scroller.el.setAttribute(ATTR_SCROLLER, '');
      // Que el panell sigui ben visible a la finestra
      const r = scroller.el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) scroller.el.scrollIntoView({ block: 'nearest', behavior: 'instant' as ScrollBehavior });
    }
    await frames();

    if (multi) {
      const r = await captureMulti(multi, jobId, msg);
      window.removeEventListener('keydown', onKey, true);
      cleanupDom();
      window.scrollTo({ left: startPos.x, top: startPos.y, behavior: 'instant' as ScrollBehavior });
      const meta: Omit<CaptureMeta, 'id' | 'createdAt'> = {
        title: document.title || location.hostname,
        url: location.href,
        mode,
        width: r.width,
        height: r.height,
        shots: r.shots,
        words: r.col.words,
        links: r.col.links,
        hints: r.col.hints,
        media: r.col.media,
        fills: r.fills,
        truncated: r.truncated,
      };
      await send({ type: 'captura:done', jobId, meta });
      return;
    }

    // 2. Àrea que es capturarà, en coordenades del contingut del scroller
    const view0 = scroller.view();
    let area: Rect;
    if (mode === 'visible') {
      const p = scroller.pos();
      area = { x: p.x, y: p.y, w: view0.w, h: view0.h };
    } else if (region) {
      area = { ...region };
    } else {
      if (msg.preload && scroller.size().h > view0.h + 8) {
        await send({ type: 'captura:phase', jobId, phase: 'loading' });
        eagerImages();
        await preloadPass(scroller, MAX_HEIGHT);
        if (cancelled) throw new Error('cancelled');
      }
      const size = scroller.size();
      const wantW = size.w > view0.w * 1.1 && !scroller.el ? Math.min(size.w, view0.w * 4, MAX_WIDTH) : view0.w;
      area = { x: 0, y: 0, w: wantW, h: size.h };
    }
    let truncated = false;
    if (area.h > MAX_HEIGHT) {
      area.h = MAX_HEIGHT;
      truncated = true;
    }
    area.w = Math.max(1, Math.round(area.w));
    area.h = Math.max(1, Math.round(area.h));

    if (framed && scroller.el) {
      const r = await captureFramed(scroller, jobId, msg.hideFixed);
      window.removeEventListener('keydown', onKey, true);
      cleanupDom();
      if (innerStart) scroller.scrollTo(innerStart.x, innerStart.y);
      window.scrollTo({ left: startPos.x, top: startPos.y, behavior: 'instant' as ScrollBehavior });
      const meta: Omit<CaptureMeta, 'id' | 'createdAt'> = {
        title: document.title || location.hostname,
        url: location.href,
        mode,
        width: r.width,
        height: r.height,
        shots: r.shots,
        words: r.col.words,
        links: r.col.links,
        hints: r.col.hints,
        media: r.col.media,
        fills: r.fills,
        truncated: r.truncated,
      };
      await send({ type: 'captura:done', jobId, meta });
      return;
    }

    // 3 i 4. Elements fixos i preses
    const col = newCollector();
    const shots: Shot[] = [];
    const counter = { index: 0, total: Math.max(1, Math.ceil(area.h / view0.h)) * Math.max(1, Math.ceil(area.w / view0.w)) };
    const trim = scroller.el && mode !== 'visible' ? cornerRadii(scroller.el) : undefined;
    const res = await shootArea(scroller, area, { jobId, col, shots, counter, hideFixed: msg.hideFixed && mode !== 'visible', offsetY: 0, trim });
    if (res.truncated) truncated = true;
    if (shots.length === 0) throw new Error('empty');
    const realH = res.height;

    // 5. Restaurar la pàgina
    window.removeEventListener('keydown', onKey, true);
    cleanupDom();
    if (scroller.el && innerStart) scroller.scrollTo(innerStart.x, innerStart.y);
    window.scrollTo({ left: startPos.x, top: startPos.y, behavior: 'instant' as ScrollBehavior });

    const meta: Omit<CaptureMeta, 'id' | 'createdAt'> = {
      title: document.title || location.hostname,
      url: location.href,
      mode,
      width: area.w,
      height: Math.round(realH),
      shots,
      words: col.words,
      links: col.links,
      hints: col.hints,
      media: col.media,
      truncated,
    };
    await send({ type: 'captura:done', jobId, meta });
  } catch (err) {
    window.removeEventListener('keydown', onKey, true);
    cleanupDom();
    try {
      if (scroller?.el && innerStart) scroller.scrollTo(innerStart.x, innerStart.y);
      window.scrollTo({ left: startPos.x, top: startPos.y, behavior: 'instant' as ScrollBehavior });
    } catch {
      // ignora
    }
    const message = err instanceof Error ? err.message : String(err);
    await send({ type: 'captura:failed', jobId, error: message }).catch(() => undefined);
  } finally {
    running = false;
  }
}
