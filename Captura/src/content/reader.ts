// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Extractor del «document net» (s'injecta a la pàgina només quan l'usuari ho demana).
 *  1. Converses d'IA (ChatGPT, Claude, Gemini, Copilot...): extreu les preguntes i les respostes.
 *  2. Articles i pàgines de text: Mozilla Readability (Apache-2.0).
 *  3. Si cal, l'usuari tria a mà la part de la pàgina que vol.
 * Retorna HTML que l'editor de document tornarà a netejar abans de mostrar-lo.
 */
import { Readability } from '@mozilla/readability';
import type { CleanDoc } from '../shared/types';
import { uiText } from './uiText';

declare global {
  interface Window {
    __capturaReaderLoaded?: boolean;
  }
}

type DocPart = Omit<CleanDoc, 'id' | 'createdAt'>;

const ATTR_UI = 'data-captura-ui';

if (!window.__capturaReaderLoaded) {
  window.__capturaReaderLoaded = true;
  chrome.runtime.onMessage.addListener((msg: { type?: string; docId?: string; docTabId?: number; lang?: string }, _s, sendResponse) => {
    if (msg?.type === 'captura:extract') {
      try {
        sendResponse({ ok: true, doc: extract() });
      } catch (err) {
        sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) });
      }
    } else if (msg?.type === 'captura:pick') {
      sendResponse({ ok: true });
      void pickElement(msg.lang ?? 'en').then((el) => {
        if (!el) return;
        const doc = fromElement(el, 'picked');
        void chrome.runtime.sendMessage({ type: 'captura:doc-picked', docId: msg.docId, docTabId: msg.docTabId, doc });
      });
    }
  });
}

function base(): Pick<DocPart, 'title' | 'url' | 'site' | 'lang'> {
  return {
    title: document.title.trim() || location.hostname,
    url: location.href,
    site: location.hostname.replace(/^www\./, ''),
    lang: document.documentElement.lang || '',
  };
}

/** Prepara una còpia d'un element: URL absolutes, fórmules en MathML i imatges diferides. */
/** Elements que la mateixa web marca per no imprimir, i caixes de navegació típiques. */
const NO_PRINT = '.noprint, .no-print, .d-print-none, .print-hide, .hide-print, .mw-editsection, .mw-jump-link, .navbox, .vertical-navbox, .metadata, .catlinks, .mw-indicators';

/** Icona petita (llapis d'editar, calendari...): fora del document. Les fórmules en imatge es conserven. */
function isIcon(img: HTMLImageElement | undefined): boolean {
  if (!img) return false;
  const r = img.getBoundingClientRect();
  const w = r.width || img.width;
  const h = r.height || img.height;
  if (!w || !h || w >= 28 || h >= 28) return false;
  return !/math|tex|latex|formula|emoji/i.test(`${img.className} ${img.alt}`) && !(img.alt || '').includes(String.fromCharCode(92));
}

function cloneClean(el: Element): HTMLElement {
  const clone = el.cloneNode(true) as HTMLElement;
  const originals = el.querySelectorAll('img');
  clone.querySelectorAll('img').forEach((img, i) => {
    const orig = originals[i] as HTMLImageElement | undefined;
    if (isIcon(orig)) {
      img.remove();
      return;
    }
    const src = orig?.currentSrc || orig?.src || img.getAttribute('data-src') || img.getAttribute('src') || '';
    if (src) img.setAttribute('src', new URL(src, location.href).href);
    img.removeAttribute('srcset');
    img.removeAttribute('loading');
  });
  clone.querySelectorAll('a[href]').forEach((a) => {
    try {
      a.setAttribute('href', new URL(a.getAttribute('href') || '', location.href).href);
    } catch {
      a.removeAttribute('href');
    }
  });
  // KaTeX / MathJax: ens quedem amb el MathML, que Chrome sap dibuixar
  clone.querySelectorAll('.katex').forEach((k) => {
    const math = k.querySelector('math');
    if (math) k.replaceWith(math.cloneNode(true));
  });
  clone.querySelectorAll('mjx-container').forEach((k) => {
    const math = k.querySelector('mjx-assistive-mml math');
    if (math) k.replaceWith(math.cloneNode(true));
  });
  clone.querySelectorAll(NO_PRINT).forEach((n) => n.remove());
  clone.querySelectorAll('button, [role="button"], nav, form, input, select, textarea, script, style, noscript, iframe, svg[aria-hidden="true"], .sr-only, [aria-hidden="true"]:not(math *)').forEach((n) => n.remove());
  return clone;
}

function textLen(html: string): number {
  const div = document.createElement('div');
  div.innerHTML = html;
  return (div.textContent || '').replace(/\s+/g, ' ').trim().length;
}

// ─── Converses d'IA ────────────────────────────────────────────────────────────────────────

interface Turn {
  role: 'user' | 'assistant';
  el: Element;
}

function chatTurns(): { tool: string; turns: Turn[] } | null {
  const host = location.hostname;
  const sortByPos = (a: Turn, b: Turn) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);

  if (/chatgpt\.com|chat\.openai\.com/.test(host)) {
    const turns = [...document.querySelectorAll('[data-message-author-role]')].map((el) => ({
      role: (el.getAttribute('data-message-author-role') === 'user' ? 'user' : 'assistant') as Turn['role'],
      el: el.querySelector('.markdown, .whitespace-pre-wrap') ?? el,
    }));
    if (turns.length) return { tool: 'ChatGPT', turns };
  }
  if (/claude\.ai/.test(host)) {
    const users = [...document.querySelectorAll('[data-testid="user-message"]')].map((el) => ({ role: 'user' as const, el }));
    const bots = [...document.querySelectorAll('.font-claude-response, .font-claude-message, [data-testid="assistant-message"]')]
      .filter((el, _i, arr) => !arr.some((o) => o !== el && o.contains(el)))
      .map((el) => ({ role: 'assistant' as const, el }));
    const turns = [...users, ...bots].sort(sortByPos);
    if (turns.length) return { tool: 'Claude', turns };
  }
  if (/gemini\.google\.com/.test(host)) {
    const users = [...document.querySelectorAll('user-query')].map((el) => ({ role: 'user' as const, el: el.querySelector('.query-text') ?? el }));
    const bots = [...document.querySelectorAll('model-response')].map((el) => ({ role: 'assistant' as const, el: el.querySelector('message-content') ?? el }));
    const turns = [...users, ...bots].sort(sortByPos);
    if (turns.length) return { tool: 'Gemini', turns };
  }
  if (/copilot\.microsoft\.com/.test(host)) {
    const users = [...document.querySelectorAll('[data-content="user-message"]')].map((el) => ({ role: 'user' as const, el }));
    const bots = [...document.querySelectorAll('[data-content="ai-message"]')].map((el) => ({ role: 'assistant' as const, el }));
    const turns = [...users, ...bots].sort(sortByPos);
    if (turns.length) return { tool: 'Copilot', turns };
  }
  if (/notebooklm\.google\.com/.test(host)) {
    const turns = [...document.querySelectorAll('chat-message, .chat-message-pair .chat-message')].map((el) => ({
      role: (/from-user|user/.test(el.className) || el.querySelector('.from-user-container') ? 'user' : 'assistant') as Turn['role'],
      el: el.querySelector('.message-text-content, .message-content') ?? el,
    }));
    if (turns.length) return { tool: 'NotebookLM', turns };
  }
  if (/perplexity\.ai/.test(host)) {
    const users = [...document.querySelectorAll('h1.group\\/query, [class*="query"] h1, div[class*="UserMessage"]')].map((el) => ({ role: 'user' as const, el }));
    const bots = [...document.querySelectorAll('.prose')].map((el) => ({ role: 'assistant' as const, el }));
    const turns = [...users, ...bots].sort(sortByPos);
    if (turns.length) return { tool: 'Perplexity', turns };
  }
  return null;
}

function extractChat(): DocPart | null {
  const found = chatTurns();
  if (!found) return null;
  const parts: string[] = [];
  for (const turn of found.turns) {
    const clone = cloneClean(turn.el);
    parts.push(`<section class="turn turn-${turn.role}" data-role="${turn.role}">${clone.innerHTML}</section>`);
  }
  const html = parts.join('\n');
  return { ...base(), byline: found.tool, html, kind: 'chat', textLength: textLen(html) };
}

// ─── Articles ──────────────────────────────────────────────────────────────────────────────

function extractArticle(): DocPart | null {
  const docClone = document.cloneNode(true) as Document;
  // Imatges diferides: copiem la font real abans que Readability faci net
  const imgs = document.images;
  docClone.querySelectorAll('img').forEach((img, i) => {
    const orig = imgs[i];
    if (isIcon(orig)) {
      img.remove();
      return;
    }
    const src = orig?.currentSrc || orig?.src;
    if (src) img.setAttribute('src', src);
  });
  docClone.querySelectorAll(`[${ATTR_UI}], ${NO_PRINT}`).forEach((n) => n.remove());
  const article = new Readability(docClone, { charThreshold: 300, keepClasses: false }).parse();
  if (!article?.content) return null;
  const holder = document.createElement('div');
  holder.innerHTML = article.content;
  const clean = cloneClean(holder);
  const html = clean.innerHTML;
  return {
    ...base(),
    title: article.title?.trim() || base().title,
    site: article.siteName?.trim() || base().site,
    byline: article.byline?.trim() || '',
    lang: article.lang || base().lang,
    html,
    kind: 'article',
    textLength: textLen(html),
  };
}

function fromElement(el: Element, kind: DocPart['kind']): DocPart {
  const html = cloneClean(el).innerHTML;
  return { ...base(), byline: '', html, kind, textLength: textLen(html) };
}

function extract(): DocPart {
  const chat = extractChat();
  if (chat && chat.textLength > 20) return chat;
  const article = extractArticle();
  if (article && article.textLength > 200) return article;
  // Últim recurs: la part principal de la pàgina
  const main = document.querySelector('main, [role="main"], article') ?? document.body;
  return fromElement(main, 'page');
}

// ─── Triar una part de la pàgina a mà ──────────────────────────────────────────────────────

function pickElement(lang: string): Promise<Element | null> {
  const L = pickTexts(lang);
  return new Promise((resolve) => {
    const host = document.createElement('div');
    host.setAttribute(ATTR_UI, '');
    host.style.cssText = 'all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>
      * { box-sizing: border-box; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
      .bar { position: fixed; top: 14px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; align-items: center;
        background: #0f172a; color: #fff; padding: 8px 10px 8px 14px; border-radius: 12px; font-size: 14px;
        box-shadow: 0 10px 30px rgba(15,23,42,.35); pointer-events: auto; max-width: calc(100vw - 24px); }
      .bar button { border: 0; border-radius: 8px; padding: 7px 12px; font-size: 13px; font-weight: 600; cursor: pointer; background: #334155; color: #fff; }
      .hover { position: fixed; border: 3px solid #14b8a6; background: rgba(20,184,166,.12); pointer-events: none; border-radius: 4px; }
      .hint { opacity: .75; font-size: 12px; }
    </style>
    <div class="bar"><span>${L.msg}</span><span class="hint">${L.keys}</span><button type="button">${L.cancel}</button></div>
    <div class="hover" style="display:none"></div>`;
    (document.documentElement || document.body).appendChild(host);
    const hover = shadow.querySelector('.hover') as HTMLElement;
    let target: Element | null = null;
    const show = () => {
      if (!target) {
        hover.style.display = 'none';
        return;
      }
      const r = target.getBoundingClientRect();
      hover.style.cssText = `display:block;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;`;
    };
    const onMove = (e: MouseEvent) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      target = el && el !== host ? el : null;
      show();
    };
    const finish = (el: Element | null) => {
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('keydown', onKey, true);
      host.remove();
      resolve(el);
    };
    const onClick = (e: MouseEvent) => {
      if (e.composedPath().includes(host)) return;
      e.preventDefault();
      e.stopPropagation();
      finish(target);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish(null);
      else if (e.key === 'ArrowUp' && target?.parentElement && target.parentElement !== document.documentElement) {
        e.preventDefault();
        target = target.parentElement;
        show();
      } else if (e.key === 'ArrowDown' && target?.firstElementChild) {
        e.preventDefault();
        target = target.firstElementChild;
        show();
      } else if (e.key === 'Enter' && target) {
        e.preventDefault();
        finish(target);
      }
    };
    shadow.querySelector('button')!.addEventListener('click', () => finish(null));
    window.addEventListener('mousemove', onMove, true);
    window.addEventListener('click', onClick, true);
    window.addEventListener('keydown', onKey, true);
  });
}

function pickTexts(lang: string): { msg: string; keys: string; cancel: string } {
  const u = uiText(lang);
  const msg: Record<string, string> = {
    ca: 'Fes clic a la part de la pàgina que vols convertir en document.',
    es: 'Haz clic en la parte de la página que quieres convertir en documento.',
    eu: 'Egin klik dokumentu bihurtu nahi duzun orriaren zatian.',
    gl: 'Fai clic na parte da páxina que queres converter en documento.',
    en: 'Click the part of the page you want to turn into a document.',
    fr: 'Cliquez sur la partie de la page à transformer en document.',
    it: 'Fai clic sulla parte della pagina da trasformare in documento.',
    pt: 'Clique na parte da página que quer transformar em documento.',
  };
  return { msg: msg[lang] ?? msg.en, keys: '↑ ↓ ↵', cancel: u.cancel };
}
