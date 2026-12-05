// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Document net: el text i les imatges d'una pàgina, maquetats per imprimir o desar en PDF amb text seleccionable.
 * Els salts de pàgina els fa el mateix Chrome, amb regles que eviten tallar imatges, taules i blocs de codi
 * i que no deixen títols sols al final d'un full.
 */
import '../shared/base.css';
import './document.css';
import TurndownService from 'turndown';
import { getDoc } from '../shared/db';
import { icon } from '../shared/icons';
import type { CleanDoc } from '../shared/types';
import { escapeHtml, initLang, mountChrome, toast } from '../shared/ui';
import { download, fileName } from '../core/exporter';
import { applyI18n, formatDate, t, type MsgKey } from '../i18n';
import { sanitize } from './sanitize';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const PREFS_KEY = 'captura_doc_v1';

interface DocPrefs {
  size: 's' | 'm' | 'l';
  font: 'sans' | 'serif';
  images: boolean;
  links: boolean;
  head: boolean;
  paper: 'a4' | 'a3' | 'a5' | 'letter';
  orientation: 'portrait' | 'landscape';
  margins: 'narrow' | 'normal' | 'wide';
}

const DEFAULTS: DocPrefs = { size: 'm', font: 'sans', images: true, links: false, head: true, paper: 'a4', orientation: 'portrait', margins: 'normal' };
const PAPER_MM: Record<DocPrefs['paper'], [number, number]> = { a4: [210, 297], a3: [297, 420], a5: [148, 210], letter: [215.9, 279.4] };
const MARGIN_MM: Record<DocPrefs['margins'], number> = { narrow: 12, normal: 18, wide: 25 };
const FONT_PT: Record<DocPrefs['size'], number> = { s: 10, m: 11.5, l: 13.5 };

let doc: CleanDoc;
let prefs: DocPrefs = { ...DEFAULTS };
let mode: 'none' | 'remove' | 'edit' = 'none';
const removed: Array<{ el: Element; parent: Node; next: Node | null }> = [];

void init();

async function init(): Promise<void> {
  await initLang();
  applyI18n();
  mountChrome();
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((e) => (e.outerHTML = icon(e.dataset.icon!, 18)));
  const saved = (await chrome.storage.local.get(PREFS_KEY))[PREFS_KEY] as Partial<DocPrefs> | undefined;
  prefs = { ...DEFAULTS, ...(saved ?? {}) };
  const id = decodeURIComponent(location.hash.slice(1));
  const d = id ? await getDoc(id) : undefined;
  if (!d) {
    $('loading').innerHTML = `<p>${escapeHtml(t('doc_missing'))}</p>`;
    return;
  }
  doc = d;
  render();
  bind();
  applyPrefs();
}

function render(): void {
  document.title = `${doc.title} · Captura`;
  $('loading').remove();
  $('docHead').hidden = false;
  $('content').hidden = false;
  $('docTitle').textContent = doc.title;
  const metaParts = [doc.byline, doc.site].filter(Boolean);
  const when = formatDate(new Date(doc.createdAt), true);
  $('docMeta').innerHTML = `${metaParts.map(escapeHtml).join(' · ')}${metaParts.length ? '<br>' : ''}<a href="${escapeHtml(doc.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(doc.url)}</a><br>${escapeHtml(t('doc_capturedOn', { date: when }))}`;
  $('source').textContent = doc.site || doc.url;
  const content = $('content');
  content.innerHTML = '';
  content.appendChild(sanitize(doc.html));
  if (doc.lang) content.lang = doc.lang;
  if (doc.kind === 'chat') {
    content.classList.add('chat');
    content.querySelectorAll('section[data-role]').forEach((s) => {
      const label = document.createElement('div');
      label.className = 'turn-label';
      label.textContent = s.getAttribute('data-role') === 'user' ? t('chat_user') : doc.byline || t('chat_assistant');
      s.prepend(label);
      s.classList.add(s.getAttribute('data-role') === 'user' ? 'turn-user' : 'turn-assistant');
    });
  }
  // Una taula ampla no ha de sortir del full
  content.querySelectorAll('table').forEach((tb) => {
    const wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    tb.replaceWith(wrap);
    wrap.appendChild(tb);
  });
  if (doc.textLength < 200 && doc.kind !== 'picked') toast(t('doc_short'), 'info', 7000);
}

function bind(): void {
  $('print').addEventListener('click', () => {
    setMode('none');
    window.print();
  });
  $('copy').addEventListener('click', () => void copyRich());
  $('saveHtml').addEventListener('click', () => download(new Blob([standaloneHtml()], { type: 'text/html' }), fileName(doc.title, 'html')));
  $('saveMd').addEventListener('click', () => download(new Blob([toMarkdown()], { type: 'text/markdown' }), fileName(doc.title, 'md')));
  $('removeMode').addEventListener('click', () => setMode(mode === 'remove' ? 'none' : 'remove'));
  $('editMode').addEventListener('click', () => setMode(mode === 'edit' ? 'none' : 'edit'));
  $('undo').addEventListener('click', undoRemove);
  $('pick').addEventListener('click', () => void pickAgain());

  $('sizeSeg').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => setPref({ size: b.dataset.size as DocPrefs['size'] })));
  $('fontSeg').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => setPref({ font: b.dataset.font as DocPrefs['font'] })));
  $('orientSeg').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => setPref({ orientation: b.dataset.orient as DocPrefs['orientation'] })));
  ($('images') as HTMLInputElement).addEventListener('change', (e) => setPref({ images: (e.target as HTMLInputElement).checked }));
  ($('links') as HTMLInputElement).addEventListener('change', (e) => setPref({ links: (e.target as HTMLInputElement).checked }));
  ($('showHead') as HTMLInputElement).addEventListener('change', (e) => setPref({ head: (e.target as HTMLInputElement).checked }));
  ($('paper') as HTMLSelectElement).addEventListener('change', (e) => setPref({ paper: (e.target as HTMLSelectElement).value as DocPrefs['paper'] }));
  ($('margins') as HTMLSelectElement).addEventListener('change', (e) => setPref({ margins: (e.target as HTMLSelectElement).value as DocPrefs['margins'] }));

  const content = $('content');
  let hoverEl: Element | null = null;
  content.addEventListener('mouseover', (e) => {
    if (mode !== 'remove') return;
    hoverEl?.classList.remove('rm-hover');
    hoverEl = removable(e.target as Element);
    hoverEl?.classList.add('rm-hover');
  });
  content.addEventListener('mouseleave', () => hoverEl?.classList.remove('rm-hover'));
  content.addEventListener('click', (e) => {
    if (mode === 'remove') {
      e.preventDefault();
      const el = removable(e.target as Element);
      if (!el) return;
      el.classList.remove('rm-hover');
      removed.push({ el, parent: el.parentNode!, next: el.nextSibling });
      el.remove();
      ($('undo') as HTMLButtonElement).disabled = false;
    } else if (mode === 'edit' && (e.target as Element).closest('a')) {
      e.preventDefault();
    }
  });
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && mode === 'remove') {
      e.preventDefault();
      undoRemove();
    } else if (e.key === 'Escape') setMode('none');
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
      setMode('none');
    }
  });
}

/** Bloc que es treu en fer clic: el més petit que tingui sentit (paràgraf, imatge, fila, element de llista...). */
function removable(target: Element | null): Element | null {
  const content = $('content');
  if (!target || !content.contains(target) || target === content) return null;
  const block = target.closest('p, li, figure, img, table, .table-wrap, pre, blockquote, h1, h2, h3, h4, h5, h6, section, dl, hr, math, div');
  return block && block !== content && content.contains(block) ? block : null;
}

function undoRemove(): void {
  const r = removed.pop();
  if (r) r.parent.insertBefore(r.el, r.next && r.next.parentNode === r.parent ? r.next : null);
  ($('undo') as HTMLButtonElement).disabled = removed.length === 0;
}

function setMode(next: typeof mode): void {
  mode = next;
  const content = $('content');
  content.classList.toggle('removing', mode === 'remove');
  content.contentEditable = mode === 'edit' ? 'true' : 'false';
  $('removeMode').setAttribute('aria-pressed', String(mode === 'remove'));
  $('editMode').setAttribute('aria-pressed', String(mode === 'edit'));
  const hint = $('modeHint');
  hint.hidden = mode === 'none';
  hint.textContent = mode === 'remove' ? t('doc_removeHint') : mode === 'edit' ? t('doc_editHint') : '';
  document.querySelectorAll('.rm-hover').forEach((e) => e.classList.remove('rm-hover'));
  if (mode === 'edit') content.focus();
}

function setPref(patch: Partial<DocPrefs>): void {
  prefs = { ...prefs, ...patch };
  void chrome.storage.local.set({ [PREFS_KEY]: prefs });
  applyPrefs();
}

function applyPrefs(): void {
  const [w0, h0] = PAPER_MM[prefs.paper];
  const [w, h] = prefs.orientation === 'landscape' ? [h0, w0] : [w0, h0];
  const m = MARGIN_MM[prefs.margins];
  const paper = $('paper');
  paper.style.setProperty('--paper-w', `${w}mm`);
  paper.style.setProperty('--margin', `${m}mm`);
  paper.style.setProperty('--font-pt', `${FONT_PT[prefs.size]}pt`);
  paper.dataset.font = prefs.font;
  paper.classList.toggle('no-images', !prefs.images);
  paper.classList.toggle('print-links', prefs.links);
  $('docHead').hidden = !prefs.head;
  $('pageStyle').textContent = `@page { size: ${w}mm ${h}mm; margin: ${m}mm; }`;
  $('sizeSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.size === prefs.size)));
  $('fontSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.font === prefs.font)));
  $('orientSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.orient === prefs.orientation)));
  ($('images') as HTMLInputElement).checked = prefs.images;
  ($('links') as HTMLInputElement).checked = prefs.links;
  ($('showHead') as HTMLInputElement).checked = prefs.head;
  ($('paper') as HTMLSelectElement).value = prefs.paper;
  ($('margins') as HTMLSelectElement).value = prefs.margins;
  const paperName = prefs.paper === 'letter' ? t('paper_letter') : prefs.paper.toUpperCase();
  $('paperSummary').textContent = `${paperName} ${t(prefs.orientation === 'portrait' ? 'orient_portraitShort' : 'orient_landscapeShort')} · ${t(('margins_' + prefs.margins) as MsgKey).toLowerCase()}`;
}

// ─── Exportació ────────────────────────────────────────────────────────────────────────────

/** Còpia del contingut visible (respectant les imatges amagades i les parts tretes). */
function exportNode(): HTMLElement {
  const wrap = document.createElement('div');
  if (prefs.head) {
    const h = $('docHead').cloneNode(true) as HTMLElement;
    h.removeAttribute('id');
    h.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
    wrap.appendChild(h);
  }
  const c = $('content').cloneNode(true) as HTMLElement;
  c.removeAttribute('contenteditable');
  c.removeAttribute('id');
  if (!prefs.images) c.querySelectorAll('img, figure').forEach((e) => e.remove());
  c.querySelectorAll('.rm-hover').forEach((e) => e.classList.remove('rm-hover'));
  wrap.appendChild(c);
  return wrap;
}

async function copyRich(): Promise<void> {
  const node = exportNode();
  const html = node.innerHTML;
  const text = node.innerText || node.textContent || '';
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([text], { type: 'text/plain' }),
      }),
    ]);
    toast(t('doc_copied'));
  } catch {
    toast(t('error_generic'), 'error');
  }
}

function standaloneHtml(): string {
  const node = exportNode();
  const font = prefs.font === 'serif' ? "Georgia, 'Times New Roman', serif" : "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  return `<!doctype html>
<html lang="${escapeHtml(doc.lang || 'ca')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(doc.title)}</title>
<style>
body { max-width: 760px; margin: 32px auto; padding: 0 20px; font: ${FONT_PT[prefs.size]}pt/1.55 ${font}; color: #111827; }
img { max-width: 100%; height: auto; }
pre { background: #f3f4f6; padding: 12px; border-radius: 8px; overflow-x: auto; white-space: pre-wrap; }
code { font-family: ui-monospace, Consolas, monospace; font-size: 0.92em; }
table { border-collapse: collapse; width: 100%; }
th, td { border: 1px solid #d1d5db; padding: 5px 8px; text-align: left; vertical-align: top; }
blockquote { border-left: 3px solid #d1d5db; margin-left: 0; padding-left: 14px; color: #374151; }
.doc-meta { color: #6b7280; font-size: 0.85em; }
.turn-label { font-weight: 700; font-size: 0.8em; text-transform: uppercase; letter-spacing: .05em; color: #0f766e; margin-bottom: 4px; }
.turn-user { background: #f1f5f9; border-radius: 10px; padding: 10px 14px; margin: 18px 0 10px; }
</style>
</head>
<body>
${node.innerHTML}
<p class="doc-meta">${escapeHtml(t('doc_madeWith'))}</p>
</body>
</html>`;
}

function toMarkdown(): string {
  const node = exportNode();
  const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-', emDelimiter: '*' });
  td.keep((node) => node.nodeName === 'TABLE' || node.nodeName.toLowerCase() === 'math');
  td.addRule('turnLabel', {
    filter: (n) => n.nodeName === 'DIV' && (n as HTMLElement).classList.contains('turn-label'),
    replacement: (content) => `\n\n**${content.trim()}**\n\n`,
  });
  return td.turndown(node.innerHTML).trim() + '\n';
}

async function pickAgain(): Promise<void> {
  const tab = await chrome.tabs.getCurrent();
  const res = (await chrome.runtime.sendMessage({ type: 'captura:doc-pick', docId: doc.id, docTabId: tab?.id })) as { ok: boolean; error?: string };
  if (!res?.ok) toast(t(res?.error === 'source-closed' ? 'doc_sourceClosed' : 'doc_pickFailed'), 'error', 5000);
}
