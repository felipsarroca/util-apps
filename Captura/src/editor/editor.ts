// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Editor de Captura: mostra la captura, permet retallar-la, ocultar dades, anotar-la i ajustar els salts de pàgina,
 * i la desa com a imatge, PDF o al porta-retalls.
 */
import '../shared/base.css';
import './editor.css';
import { Composition } from '../core/compose';
import { COLORS, HIGHLIGHT, arrowHead, normRect, strokeOf, textSizeOf } from '../core/annotate';
import { breaksFor, clipboardImage, cropOf, download, exportImages, exportPdf, exportSheetImages, fileName, layoutFor, layoutKey, type Prepared } from '../core/exporter';
import { getCapture, getEdits, getShot, putCapture, putEdits } from '../shared/db';
import { icon } from '../shared/icons';
import { loadSettings, saveSettings } from '../shared/settings';
import type { Annotation, AnnKind, CaptureMeta, EditState, PdfOptions, Rect, Redaction, Settings } from '../shared/types';
import { FEEDBACK_URL, HOME_URL, SITE_URL, escapeHtml, initLang, mountChrome, onBeforeLangReload, toast } from '../shared/ui';
import { applyI18n, formatDate, formatNumber, t, tn, type MsgKey } from '../i18n';

type Tool = 'select' | 'crop' | 'hide' | AnnKind;

interface Action {
  undo(): void;
  redo(): void;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

let meta: CaptureMeta;
let comp: Composition;
let edits: EditState = { crop: null, annotations: [], redactions: [], manualBreaks: null };
let settings: Settings;
let prepared: Prepared;
let tool: Tool = 'select';
let color = COLORS[0];
let hideStyle: Redaction['style'] = 'solid';
/** Mida triada per a les anotacions noves (gruix del traç o mida del text). */
let annScale = 1;
const SCALES = [0.6, 1, 1.6];
let view: 'image' | 'pages' = 'image';
let zoomPref = 'fit';
let zoom = 1;
let selected: string | null = null;
let busy = false;
const undoStack: Action[] = [];
const redoStack: Action[] = [];
let draft: { kind: Tool; x1: number; y1: number; x2: number; y2: number } | null = null;
/** Moviment d'una anotació amb l'eina Selecciona. */
let moving: { id: string; start: { x: number; y: number }; before: Annotation } | null = null;
/** Retall en curs: dibuixar-ne un de nou, moure'l o estirar-ne una vora. */
let cropDrag: { mode: string; start: { x: number; y: number }; rect: Rect } | null = null;
let cropLive: Rect | null = null;
/** Proporció fixa del retall (amplada / alçada); 0 = lliure. */
let cropRatio = 0;
/** Últim retall fet en qualsevol captura, per repetir-lo igual en una altra. */
let lastCrop: Rect | null = null;
const LAST_CROP_KEY = 'captura_lastcrop_v1';
/** Desplaçament automàtic quan s'arrossega prop de la vora de la vista. */
let lastPointer: { x: number; y: number; shift: boolean } | null = null;
let autoScrollRaf = 0;
/** Salt de pàgina que s'està arrossegant (vista de fulls). */
let breakDrag: ((clientX: number, clientY: number) => void) | null = null;
let breaksCache: { key: string; breaks: number[] } | null = null;

// ─── Inici ─────────────────────────────────────────────────────────────────────────────────

void init();

async function init(): Promise<void> {
  await initLang();
  applyI18n();
  mountChrome();
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((e) => (e.outerHTML = icon(e.dataset.icon!, 18)));
  settings = await loadSettings();
  lastCrop = ((await chrome.storage.local.get(LAST_CROP_KEY).catch(() => ({}))) as Record<string, Rect | undefined>)[LAST_CROP_KEY] ?? null;
  const id = decodeURIComponent(location.hash.slice(1));
  const m = id ? await getCapture(id) : undefined;
  if (!m) {
    showMissing();
    return;
  }
  meta = m;
  document.title = `${meta.title} · Captura`;
  ($('title') as HTMLInputElement).value = meta.title;
  const loadingText = $('loading').querySelector('span')!;
  comp = await Composition.load(meta, (i) => getShot(meta.id, i), (d, n) => (loadingText.textContent = `${t('editor_loading')} ${d}/${n}`));
  const saved = await getEdits(meta.id);
  if (saved) edits = Object.assign(edits, saved);
  for (const r of edits.redactions) comp.redact(r);
  prepared = { meta, comp, edits };
  $('loading').remove();
  $('sheet').hidden = false;
  const tiles = $('tiles');
  for (const tile of comp.tiles) tiles.appendChild(tile.canvas);
  if (meta.truncated) notice(t('notice_truncated', { n: formatNumber(meta.height) }));
  buildTools();
  bindOptions();
  bindView();
  bindSheet();
  bindKeys();
  $('help').addEventListener('click', openHelp);
  $('copy').addEventListener('click', () => void doCopy());
  $('saveImg').addEventListener('click', () => void doImage());
  $('savePdf').addEventListener('click', () => void doPdf());
  ($('title') as HTMLInputElement).addEventListener('change', (e) => {
    meta.title = (e.target as HTMLInputElement).value.trim() || meta.title;
    document.title = `${meta.title} · Captura`;
    void putCapture(meta);
  });
  // Es recalcula només si canvia l'amplada útil, i al fotograma següent: així no es crea un bucle
  // (la barra de desplaçament que apareix i desapareix) ni l'avís «ResizeObserver loop» de Chrome.
  let lastW = $('scroll').clientWidth;
  let resizeRaf = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      const w = $('scroll').clientWidth;
      if (w === lastW) return;
      lastW = w;
      layout();
    });
  }).observe($('scroll'));
  layout();
  updateSummaries();
}

function showMissing(): void {
  $('loading').innerHTML = `<p>${escapeHtml(t('editor_missing'))}</p><a class="btn" href="./library.html">${escapeHtml(t('editor_library'))}</a>`;
}

function notice(text: string): void {
  const n = $('notice');
  n.textContent = text;
  n.hidden = false;
}

// ─── Eines ─────────────────────────────────────────────────────────────────────────────────

const TOOLS: Array<{ id: Tool; icon: string; key: MsgKey; short: string }> = [
  { id: 'select', icon: 'select', key: 'tool_select', short: 'V' },
  { id: 'crop', icon: 'crop', key: 'tool_crop', short: 'C' },
  { id: 'hide', icon: 'hide', key: 'tool_hide', short: 'O' },
  { id: 'highlight', icon: 'highlight', key: 'tool_highlight', short: 'H' },
  { id: 'arrow', icon: 'arrow', key: 'tool_arrow', short: 'F' },
  { id: 'rect', icon: 'rect', key: 'tool_rect', short: 'R' },
  { id: 'text', icon: 'text', key: 'tool_text', short: 'T' },
  { id: 'step', icon: 'step', key: 'tool_step', short: 'N' },
];

function buildTools(): void {
  const nav = $('tools');
  nav.innerHTML = '';
  for (const def of TOOLS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tool';
    b.dataset.tool = def.id;
    b.title = `${t(def.key)} (${def.short})`;
    b.setAttribute('aria-label', t(def.key));
    b.innerHTML = `${icon(def.icon, 20)}<span>${escapeHtml(t(def.key))}</span>`;
    b.addEventListener('click', () => setTool(def.id));
    nav.appendChild(b);
  }
  const sep = document.createElement('div');
  sep.className = 'tool-sep';
  nav.appendChild(sep);
  for (const [id, ic, key] of [
    ['undo', 'undo', 'tool_undo'],
    ['redo', 'redo', 'tool_redo'],
  ] as const) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tool';
    b.id = id;
    b.title = `${t(key)} (Ctrl+${id === 'undo' ? 'Z' : 'Y'})`;
    b.setAttribute('aria-label', t(key));
    b.innerHTML = `${icon(ic, 20)}<span>${escapeHtml(t(key))}</span>`;
    b.addEventListener('click', () => (id === 'undo' ? undo() : redo()));
    nav.appendChild(b);
  }
  setTool('select');
}

function setTool(next: Tool): void {
  const wasCrop = tool === 'crop';
  const scroll = $('scroll');
  const before = { top: scroll.scrollTop / zoom, left: scroll.scrollLeft / zoom };
  tool = next;
  document.querySelectorAll<HTMLElement>('.tool[data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === tool)));
  $('sheet').dataset.tool = tool;
  // Mentre es retalla es veu la imatge sencera: la vista de fulls no hi té sentit
  $('viewSeg').hidden = tool === 'crop';
  if (tool !== 'select') selected = null;
  renderToolOptions();
  if (wasCrop !== (tool === 'crop') && meta) {
    // Amb Retalla es mostra la captura sencera; es manté a la vista la mateixa zona
    const c = edits.crop;
    layout();
    if (c) {
      const sign = tool === 'crop' ? 1 : -1;
      scroll.scrollTop = (before.top + sign * c.y) * zoom;
      scroll.scrollLeft = (before.left + sign * c.x) * zoom;
    }
  } else {
    renderOverlay();
  }
}

/** Zona de la captura que es mostra: tota mentre es retalla, si no la retallada. */
function viewCrop(): Rect {
  return tool === 'crop' ? { x: 0, y: 0, w: meta.width, h: meta.height } : cropOf(prepared);
}

function renderToolOptions(): void {
  const box = $('toolOptions');
  box.innerHTML = '';
  if (tool === 'hide') {
    const seg = document.createElement('div');
    seg.className = 'seg';
    for (const [style, key] of [
      ['solid', 'hide_solid'],
      ['pixel', 'hide_pixel'],
    ] as const) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = t(key);
      b.setAttribute('aria-pressed', String(hideStyle === style));
      b.addEventListener('click', () => {
        hideStyle = style;
        renderToolOptions();
      });
      seg.appendChild(b);
    }
    box.appendChild(seg);
    const hint = document.createElement('span');
    hint.className = 'hint';
    hint.textContent = t('hint_hide');
    box.appendChild(hint);
    return;
  }
  const sel = selected ? edits.annotations.find((a) => a.id === selected) : null;
  if (tool === 'highlight' || tool === 'arrow' || tool === 'rect' || tool === 'text' || tool === 'step' || sel) {
    const palette = tool === 'highlight' || sel?.kind === 'highlight' ? [HIGHLIGHT, '#86efac', '#93c5fd', '#f9a8d4'] : COLORS;
    const current = sel ? sel.color : tool === 'highlight' ? (palette.includes(color) ? color : HIGHLIGHT) : color;
    for (const c of palette) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch';
      b.style.setProperty('--c', c);
      b.setAttribute('aria-pressed', String(c === current));
      b.setAttribute('aria-label', c);
      b.addEventListener('click', () => {
        color = c;
        if (sel) changeAnnotation(sel.id, { color: c });
        renderToolOptions();
      });
      box.appendChild(b);
    }
  }
  const sizeKind = sel ? sel.kind : tool;
  if (sizeKind === 'arrow' || sizeKind === 'rect' || sizeKind === 'text' || sizeKind === 'step') box.appendChild(sizeSegment(sizeKind, sel));
  if (sel) {
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn ghost danger';
    del.innerHTML = `${icon('trash', 16)}<span>${escapeHtml(t('editor_delete'))}</span>`;
    del.addEventListener('click', () => deleteAnnotation(sel.id));
    box.appendChild(del);
  } else if (tool === 'crop') {
    renderCropOptions(box);
  } else if (tool === 'select' && view === 'pages') {
    const hint = document.createElement('span');
    hint.className = 'hint';
    hint.textContent = t('hint_breaks');
    box.appendChild(hint);
  }
}

/** Tres mides: per a fletxes i requadres, el gruix del traç; per a textos i números, la mida de la lletra. */
function sizeSegment(kind: AnnKind, sel: Annotation | null | undefined): HTMLElement {
  const seg = document.createElement('div');
  seg.className = 'seg sizes';
  seg.setAttribute('role', 'group');
  const isText = kind === 'text' || kind === 'step';
  const names: MsgKey[] = isText ? ['size_s', 'size_m', 'size_l'] : ['stroke_s', 'size_m', 'stroke_l'];
  const current = sel ? sel.scale ?? 1 : annScale;
  SCALES.forEach((v, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = t(names[i]);
    b.setAttribute('aria-label', t(names[i]));
    b.setAttribute('aria-pressed', String(Math.abs(current - v) < 0.01));
    b.innerHTML = isText
      ? `<span style="font-weight:800;font-size:${[11, 14, 18][i]}px;line-height:1">A</span>`
      : `<svg width="22" height="16" viewBox="0 0 22 16" aria-hidden="true"><path d="M3 8h16" stroke="currentColor" stroke-linecap="round" stroke-width="${[1.6, 3, 5][i]}"/></svg>`;
    b.addEventListener('click', () => {
      annScale = v;
      if (sel) changeAnnotation(sel.id, { scale: v });
      else renderToolOptions();
    });
    seg.appendChild(b);
  });
  return seg;
}

function renderCropOptions(box: HTMLElement): void {
  box.title = t('hint_crop');
  const c = cropLive ?? edits.crop ?? { x: 0, y: 0, w: meta.width, h: meta.height };
  const fields: Array<[keyof Rect, 'crop_x' | 'crop_y' | 'crop_w' | 'crop_h']> = [
    ['x', 'crop_x'],
    ['y', 'crop_y'],
    ['w', 'crop_w'],
    ['h', 'crop_h'],
  ];
  for (const [k, key] of fields) {
    const label = document.createElement('label');
    label.className = 'num';
    label.innerHTML = `<span>${escapeHtml(t(key))}</span><input type="number" min="0" step="1" inputmode="numeric" data-k="${k}" value="${toPx(c[k])}" />`;
    label.querySelector('input')!.addEventListener('change', () => {
      const v = (name: keyof Rect) => (Number((box.querySelector(`input[data-k="${name}"]`) as HTMLInputElement).value) || 0) / comp.scale;
      let next = { x: v('x'), y: v('y'), w: v('w'), h: v('h') };
      if (cropRatio && k === 'w') next.h = next.w / cropRatio;
      if (cropRatio && k === 'h') next.w = next.h * cropRatio;
      next = clampRect(next);
      setCrop(isWhole(next) ? null : next);
      scrollToCrop();
    });
    box.appendChild(label);
  }
  const unit = document.createElement('span');
  unit.className = 'hint';
  unit.textContent = 'px';
  box.appendChild(unit);
  const ratio = document.createElement('select');
  ratio.className = 'ratio';
  ratio.title = t('crop_ratio');
  ratio.setAttribute('aria-label', t('crop_ratio'));
  const ratios: Array<[number, string]> = [
    [0, t('ratio_free')],
    [210 / 297, `A4 ${t('orient_portraitShort')}`],
    [297 / 210, `A4 ${t('orient_landscapeShort')}`],
    [16 / 9, '16:9'],
    [4 / 3, '4:3'],
    [1, '1:1'],
  ];
  for (const [v, text] of ratios) {
    const o = document.createElement('option');
    o.value = String(v);
    o.textContent = text;
    o.selected = Math.abs(v - cropRatio) < 1e-6;
    ratio.appendChild(o);
  }
  ratio.addEventListener('change', () => {
    cropRatio = Number(ratio.value);
    if (cropRatio) {
      // S'aplica al retall actual (o a la captura sencera), centrat
      const base = edits.crop ?? { x: 0, y: 0, w: meta.width, h: Math.min(meta.height, meta.width / cropRatio) };
      let w = base.w;
      let h = w / cropRatio;
      if (h > meta.height) {
        h = meta.height;
        w = h * cropRatio;
      }
      setCrop(clampRect({ x: base.x + (base.w - w) / 2, y: base.y, w, h }));
    } else {
      renderToolOptions();
    }
  });
  box.appendChild(ratio);
  if (lastCrop && !sameRect(lastCrop, edits.crop)) {
    const fitted = clampRect(lastCrop);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn ghost';
    b.innerHTML = `${icon('redo', 16)}<span>${escapeHtml(t('crop_last'))}</span>`;
    b.title = t('crop_lastTitle', { w: toPx(fitted.w), h: toPx(fitted.h) });
    b.addEventListener('click', () => {
      setCrop(fitted);
      scrollToCrop();
    });
    box.appendChild(b);
  }
}

/** Actualitza les caselles de mida mentre s'arrossega, sense refer la barra. */
function syncCropInputs(): void {
  const c = cropLive ?? edits.crop ?? { x: 0, y: 0, w: meta.width, h: meta.height };
  document.querySelectorAll<HTMLInputElement>('#toolOptions input[data-k]').forEach((input) => {
    if (document.activeElement !== input) input.value = String(toPx(c[input.dataset.k as keyof Rect]));
  });
}

/** Les mides es mostren en píxels de la imatge final (com la capçalera), no en píxels de la pàgina. */
function toPx(v: number): number {
  return Math.round(v * comp.scale);
}

/** Porta el retall a la vista (després d'escriure'n les mides o de repetir-lo). */
function scrollToCrop(): void {
  const c = edits.crop;
  if (!c) return;
  const scroll = $('scroll');
  const sheet = $('sheet');
  scroll.scrollTop = Math.max(0, sheet.offsetTop + c.y * zoom - 40);
}

function clampRect(r: Rect): Rect {
  const W = meta.width;
  const H = meta.height;
  const w = Math.max(16, Math.min(W, Math.round(r.w)));
  const h = Math.max(16, Math.min(H, Math.round(r.h)));
  return { x: Math.max(0, Math.min(W - w, Math.round(r.x))), y: Math.max(0, Math.min(H - h, Math.round(r.y))), w, h };
}

function isWhole(r: Rect): boolean {
  return r.x <= 0 && r.y <= 0 && r.w >= meta.width && r.h >= meta.height;
}

function sameRect(a: Rect | null, b: Rect | null): boolean {
  if (!a || !b) return a === b;
  return Math.round(a.x) === Math.round(b.x) && Math.round(a.y) === Math.round(b.y) && Math.round(a.w) === Math.round(b.w) && Math.round(a.h) === Math.round(b.h);
}

// ─── Desfer i refer ────────────────────────────────────────────────────────────────────────

function commit(action: Action): void {
  action.redo();
  undoStack.push(action);
  if (undoStack.length > 200) undoStack.shift();
  redoStack.length = 0;
  changed();
}

function undo(): void {
  const a = undoStack.pop();
  if (!a) return;
  a.undo();
  redoStack.push(a);
  changed();
}

function redo(): void {
  const a = redoStack.pop();
  if (!a) return;
  a.redo();
  undoStack.push(a);
  changed();
}

let saveTimer = 0;
function changed(): void {
  ($('undo') as HTMLButtonElement).disabled = undoStack.length === 0;
  ($('redo') as HTMLButtonElement).disabled = redoStack.length === 0;
  breaksCache = null;
  layout();
  renderToolOptions();
  updateSummaries();
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => void putEdits(meta.id, edits), 300);
  onBeforeLangReload(() => putEdits(meta.id, edits));
}

const uid = () => Math.random().toString(36).slice(2, 10);

function addAnnotation(a: Annotation): void {
  commit({
    redo: () => edits.annotations.push(a),
    undo: () => (edits.annotations = edits.annotations.filter((x) => x.id !== a.id)),
  });
}

function changeAnnotation(id: string, patch: Partial<Annotation>, before?: Annotation): void {
  const idx = edits.annotations.findIndex((x) => x.id === id);
  if (idx < 0) return;
  const old = before ?? { ...edits.annotations[idx] };
  const next = { ...edits.annotations[idx], ...patch };
  commit({
    redo: () => {
      const i = edits.annotations.findIndex((x) => x.id === id);
      if (i >= 0) edits.annotations[i] = { ...next };
    },
    undo: () => {
      const i = edits.annotations.findIndex((x) => x.id === id);
      if (i >= 0) edits.annotations[i] = { ...old };
    },
  });
}

function deleteAnnotation(id: string): void {
  const idx = edits.annotations.findIndex((x) => x.id === id);
  if (idx < 0) return;
  const a = edits.annotations[idx];
  selected = null;
  commit({
    redo: () => (edits.annotations = edits.annotations.filter((x) => x.id !== id)),
    undo: () => edits.annotations.splice(Math.min(idx, edits.annotations.length), 0, a),
  });
}

function setCrop(next: Rect | null): void {
  if (next) {
    lastCrop = { ...next };
    void chrome.storage.local.set({ [LAST_CROP_KEY]: lastCrop }).catch(() => undefined);
  }
  const before = edits.crop;
  const breaksBefore = edits.manualBreaks;
  commit({
    redo: () => {
      edits.crop = next;
      edits.manualBreaks = null;
    },
    undo: () => {
      edits.crop = before;
      edits.manualBreaks = breaksBefore;
    },
  });
}

function addRedaction(r: Redaction): void {
  let patches = comp.redact(r);
  // Ja s'ha aplicat: l'acció comença «feta»
  edits.redactions.push(r);
  const action: Action = {
    redo: () => {
      patches = comp.redact(r);
      edits.redactions.push(r);
    },
    undo: () => {
      comp.restore(patches);
      edits.redactions = edits.redactions.filter((x) => x !== r);
    },
  };
  undoStack.push(action);
  redoStack.length = 0;
  changed();
}

function setManualBreaks(breaks: number[] | null): void {
  const before = edits.manualBreaks;
  const key = layoutKey(prepared, settings.pdf);
  const next = breaks ? { key, breaks: [...breaks].sort((a, b) => a - b) } : null;
  commit({
    redo: () => (edits.manualBreaks = next),
    undo: () => (edits.manualBreaks = before),
  });
}

// ─── Visualització ─────────────────────────────────────────────────────────────────────────

function bindView(): void {
  $('viewSeg').querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
    b.addEventListener('click', () => {
      view = b.dataset.view as typeof view;
      $('viewSeg').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      layout();
      renderToolOptions();
    }),
  );
  const zoomSel = $('zoom') as HTMLSelectElement;
  zoomSel.addEventListener('change', () => {
    zoomPref = zoomSel.value;
    layout();
  });
  $('uncrop').addEventListener('click', () => setCrop(null));
  $('resetBreaks').addEventListener('click', () => setManualBreaks(null));
}

function layout(): void {
  if (!comp) return;
  const c = viewCrop();
  const scroll = $('scroll');
  const avail = Math.max(200, scroll.clientWidth - 56);
  zoom = zoomPref === 'fit' ? Math.min(1, avail / c.w) : Number(zoomPref);
  const W = meta.width;
  const H = meta.height;
  const sheet = $('sheet');
  sheet.style.width = `${c.w * zoom}px`;
  sheet.style.height = `${c.h * zoom}px`;
  const inner = $('inner');
  inner.style.width = `${W * zoom}px`;
  inner.style.height = `${H * zoom}px`;
  inner.style.left = `${-c.x * zoom}px`;
  inner.style.top = `${-c.y * zoom}px`;
  for (const tile of comp.tiles) {
    const st = tile.canvas.style;
    st.top = `${(tile.y / comp.scale) * zoom}px`;
    st.width = `${W * zoom}px`;
    st.height = `${(tile.h / comp.scale) * zoom}px`;
  }
  const svg = $('overlay') as unknown as SVGSVGElement;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('width', String(W * zoom));
  svg.setAttribute('height', String(H * zoom));
  $('uncrop').hidden = !edits.crop;
  const manual = !!edits.manualBreaks && edits.manualBreaks.key === layoutKey(prepared, settings.pdf);
  $('resetBreaks').hidden = !(view === 'pages' && manual);
  renderOverlay();
  renderBreaks();
}

function svgAnnotation(a: Annotation, extraClass = ''): string {
  const W = meta.width;
  const sw = strokeOf(a, W);
  const cls = `ann ${extraClass}`;
  switch (a.kind) {
    case 'rect': {
      const r = normRect(a);
      return `<rect data-id="${a.id}" class="${cls}" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="transparent" stroke="${a.color}" stroke-width="${sw}" rx="2"/>`;
    }
    case 'highlight': {
      const r = normRect(a);
      return `<rect data-id="${a.id}" class="${cls}" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${a.color}" fill-opacity="0.38"/>`;
    }
    case 'arrow': {
      const head = arrowHead(a, sw);
      const ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
      const back = sw * 3;
      return `<g data-id="${a.id}" class="${cls}"><line x1="${a.x1}" y1="${a.y1}" x2="${a.x2 - back * Math.cos(ang)}" y2="${a.y2 - back * Math.sin(ang)}" stroke="${a.color}" stroke-width="${sw}" stroke-linecap="round"/><polygon points="${head.map((p) => p.join(',')).join(' ')}" fill="${a.color}"/><line x1="${a.x1}" y1="${a.y1}" x2="${a.x2}" y2="${a.y2}" stroke="transparent" stroke-width="${sw * 5}"/></g>`;
    }
    case 'text': {
      const size = textSizeOf(a, W);
      const lines = (a.text ?? '').split('\n');
      const spans = lines.map((l, i) => `<tspan x="${a.x1}" dy="${i === 0 ? size * 0.9 : size * 1.2}">${escapeHtml(l) || ' '}</tspan>`).join('');
      return `<text data-id="${a.id}" class="${cls}" x="${a.x1}" y="${a.y1}" font-size="${size}" font-weight="700" fill="${a.color}" stroke="#fff" stroke-width="${Math.max(2, size * 0.18)}" paint-order="stroke" style="font-family: system-ui, sans-serif">${spans}</text>`;
    }
    case 'step': {
      const r = textSizeOf(a, W) * 0.85;
      return `<g data-id="${a.id}" class="${cls}"><circle cx="${a.x1}" cy="${a.y1}" r="${r}" fill="${a.color}" stroke="#fff" stroke-width="${Math.max(1.5, r * 0.14)}"/><text x="${a.x1}" y="${a.y1 + r * 0.05}" font-size="${r * 1.15}" font-weight="800" fill="#fff" text-anchor="middle" dominant-baseline="central" style="font-family: system-ui, sans-serif">${a.n ?? 1}</text></g>`;
    }
  }
}

function annotationBox(a: Annotation): Rect {
  const W = meta.width;
  if (a.kind === 'text') {
    const size = textSizeOf(a, W);
    const lines = (a.text ?? '').split('\n');
    const w = Math.max(...lines.map((l) => l.length)) * size * 0.6;
    return { x: a.x1, y: a.y1, w, h: lines.length * size * 1.2 };
  }
  if (a.kind === 'step') {
    const r = textSizeOf(a, W) * 0.85;
    return { x: a.x1 - r, y: a.y1 - r, w: r * 2, h: r * 2 };
  }
  return normRect(a);
}

function renderOverlay(): void {
  if (!meta) return;
  const svg = $('overlay');
  const parts: string[] = [];
  for (const a of edits.annotations) parts.push(svgAnnotation(a, a.id === selected ? 'selected' : ''));
  if (selected) {
    const a = edits.annotations.find((x) => x.id === selected);
    if (a) {
      const b = annotationBox(a);
      const pad = 6;
      parts.push(`<rect class="sel-box" x="${b.x - pad}" y="${b.y - pad}" width="${b.w + pad * 2}" height="${b.h + pad * 2}" fill="none" stroke="#0d9488" stroke-width="${1.5 / zoom}" stroke-dasharray="${6 / zoom} ${4 / zoom}"/>`);
    }
  }
  if (draft) {
    const r = { x: Math.min(draft.x1, draft.x2), y: Math.min(draft.y1, draft.y2), w: Math.abs(draft.x2 - draft.x1), h: Math.abs(draft.y2 - draft.y1) };
    if (draft.kind === 'hide') {
      parts.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="rgba(31,41,55,.75)" stroke="#e11d48" stroke-width="${2 / zoom}"/>`);
    } else {
      const temp: Annotation = { id: 'draft', kind: draft.kind as AnnKind, x1: draft.x1, y1: draft.y1, x2: draft.x2, y2: draft.y2, color: currentColor(draft.kind), scale: annScale };
      parts.push(svgAnnotation(temp));
    }
  }
  if (tool === 'crop') parts.push(cropOverlay());
  svg.innerHTML = parts.join('');
}

function cropOverlay(): string {
  const r = cropLive ?? edits.crop;
  if (!r) return '';
  const W = meta.width;
  const H = meta.height;
  const s = 1 / zoom;
  const out = [
    `<path d="M0 0H${W}V${H}H0Z M${r.x} ${r.y}V${r.y + r.h}H${r.x + r.w}V${r.y}Z" fill="rgba(15,23,42,.5)" fill-rule="evenodd"/>`,
    `<rect class="crop-box" data-crop="move" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="transparent" stroke="#fff" stroke-width="${2 * s}" stroke-dasharray="${6 * s} ${4 * s}"/>`,
  ];
  const hs = 13 * s;
  const xs = { w: r.x, c: r.x + r.w / 2, e: r.x + r.w };
  const ys = { n: r.y, c: r.y + r.h / 2, s: r.y + r.h };
  const handles: Array<[string, number, number]> = [
    ['nw', xs.w, ys.n], ['n', xs.c, ys.n], ['ne', xs.e, ys.n], ['e', xs.e, ys.c],
    ['se', xs.e, ys.s], ['s', xs.c, ys.s], ['sw', xs.w, ys.s], ['w', xs.w, ys.c],
  ];
  for (const [m, x, y] of handles) {
    out.push(`<rect class="crop-handle" data-crop="${m}" x="${x - hs / 2}" y="${y - hs / 2}" width="${hs}" height="${hs}" rx="${2 * s}" fill="#fff" stroke="#0d9488" stroke-width="${2 * s}"/>`);
  }
  const label = `${formatNumber(toPx(r.w))} × ${formatNumber(toPx(r.h))}`;
  const fs = 12 * s;
  const ly = r.y > 24 * s ? r.y - 8 * s : r.y + r.h + 18 * s;
  out.push(`<text x="${r.x + 2 * s}" y="${ly}" font-size="${fs}" font-family="system-ui, sans-serif" font-weight="700" fill="#fff" stroke="#0f172a" stroke-width="${3 * s}" paint-order="stroke">${label} px</text>`);
  return out.join('');
}

function currentColor(kind: Tool): string {
  if (kind === 'highlight') return [HIGHLIGHT, '#86efac', '#93c5fd', '#f9a8d4'].includes(color) ? color : HIGHLIGHT;
  return COLORS.includes(color) ? color : COLORS[0];
}

// ─── Salts de pàgina ───────────────────────────────────────────────────────────────────────

function currentBreaks(): number[] {
  const key = `${layoutKey(prepared, settings.pdf)}|${settings.pdf.smartBreaks}|${edits.redactions.length}|${JSON.stringify(edits.manualBreaks)}`;
  if (breaksCache?.key === key) return breaksCache.breaks;
  const breaks = breaksFor(prepared, settings.pdf);
  breaksCache = { key, breaks };
  return breaks;
}

function renderBreaks(): void {
  const box = $('breaks');
  box.innerHTML = '';
  $('sheet').classList.toggle('paged', view === 'pages' && tool !== 'crop');
  if (view !== 'pages' || tool === 'crop') return;
  const breaks = currentBreaks();
  const c = cropOf(prepared);
  const edges = [0, ...breaks, c.h];
  edges.slice(0, -1).forEach((y, i) => {
    const chip = document.createElement('div');
    chip.className = 'page-chip';
    chip.style.top = `${y * zoom + 8}px`;
    chip.textContent = t('page_n', { n: i + 1 });
    box.appendChild(chip);
  });
  breaks.forEach((y, i) => {
    const line = document.createElement('div');
    line.className = 'break-line';
    line.style.top = `${y * zoom}px`;
    line.innerHTML = `<span class="grip" title="${escapeHtml(t('break_drag'))}"></span><button type="button" class="break-del" title="${escapeHtml(t('break_delete'))}" aria-label="${escapeHtml(t('break_delete'))}">${icon('close', 14)}</button>`;
    line.querySelector('.break-del')!.addEventListener('click', (e) => {
      e.stopPropagation();
      setManualBreaks(breaks.filter((_, j) => j !== i));
    });
    line.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.break-del')) return;
      e.preventDefault();
      e.stopPropagation();
      line.setPointerCapture(e.pointerId);
      const sheetTop = () => $('sheet').getBoundingClientRect().top;
      const lo = (i > 0 ? breaks[i - 1] : 0) + 20;
      const hi = (i < breaks.length - 1 ? breaks[i + 1] : c.h) - 20;
      let ny = y;
      const place = (clientY: number) => {
        ny = Math.max(lo, Math.min(hi, (clientY - sheetTop()) / zoom));
        line.style.top = `${ny * zoom}px`;
      };
      breakDrag = (_x, cy) => place(cy);
      const move = (ev: PointerEvent) => {
        lastPointer = { x: ev.clientX, y: ev.clientY, shift: false };
        startAutoScroll();
        place(ev.clientY);
      };
      const up = () => {
        breakDrag = null;
        stopAutoScroll();
        line.removeEventListener('pointermove', move);
        line.removeEventListener('pointerup', up);
        if (Math.abs(ny - y) > 0.5) setManualBreaks(breaks.map((b, j) => (j === i ? Math.round(ny * 10) / 10 : b)));
      };
      line.addEventListener('pointermove', move);
      line.addEventListener('pointerup', up);
    });
    box.appendChild(line);
  });
}

// ─── Interacció amb la imatge ──────────────────────────────────────────────────────────────

function point(e: PointerEvent | MouseEvent): { x: number; y: number } {
  return pointAt(e.clientX, e.clientY);
}

function pointAt(clientX: number, clientY: number): { x: number; y: number } {
  const r = $('inner').getBoundingClientRect();
  return { x: (clientX - r.left) / zoom, y: (clientY - r.top) / zoom };
}

/** Mentre s'arrossega a prop de la vora (o fora) de la vista, la vista es desplaça sola. */
function startAutoScroll(): void {
  if (!autoScrollRaf) autoScrollRaf = requestAnimationFrame(autoScrollStep);
}

function stopAutoScroll(): void {
  cancelAnimationFrame(autoScrollRaf);
  autoScrollRaf = 0;
  lastPointer = null;
}

function autoScrollStep(): void {
  autoScrollRaf = 0;
  if (!lastPointer || !(draft || moving || cropDrag || breakDrag)) return;
  const scroll = $('scroll');
  const box = scroll.getBoundingClientRect();
  const EDGE = 60;
  const speed = (dist: number) => Math.min(48, Math.ceil((EDGE - dist) / 2.4));
  const p = lastPointer;
  let vy = 0;
  let vx = 0;
  if (p.y < box.top + EDGE) vy = -speed(p.y - box.top);
  else if (p.y > box.bottom - EDGE) vy = speed(box.bottom - p.y);
  if (p.x < box.left + EDGE) vx = -speed(p.x - box.left);
  else if (p.x > box.right - EDGE) vx = speed(box.right - p.x);
  if (vx || vy) {
    const top = scroll.scrollTop;
    const left = scroll.scrollLeft;
    scroll.scrollTop += vy;
    scroll.scrollLeft += vx;
    if (scroll.scrollTop !== top || scroll.scrollLeft !== left) dragTo(p.x, p.y, p.shift);
  }
  autoScrollRaf = requestAnimationFrame(autoScrollStep);
}

/** Actualitza el que s'està arrossegant segons la posició del punter. */
function dragTo(clientX: number, clientY: number, shift: boolean): void {
  if (breakDrag) {
    breakDrag(clientX, clientY);
    return;
  }
  if (moving) {
    const p = pointAt(clientX, clientY);
    const dx = p.x - moving.start.x;
    const dy = p.y - moving.start.y;
    const a = edits.annotations.find((x) => x.id === moving!.id);
    if (a) {
      a.x1 = moving.before.x1 + dx;
      a.x2 = moving.before.x2 + dx;
      a.y1 = moving.before.y1 + dy;
      a.y2 = moving.before.y2 + dy;
      renderOverlay();
    }
    return;
  }
  if (cropDrag) {
    const raw = pointAt(clientX, clientY);
    cropLive = cropRectFor(cropDrag, { x: Math.max(0, Math.min(meta.width, raw.x)), y: Math.max(0, Math.min(meta.height, raw.y)) });
    syncCropInputs();
    renderOverlay();
    return;
  }
  if (!draft) return;
  const p = clampToCrop(pointAt(clientX, clientY));
  draft.x2 = p.x;
  draft.y2 = p.y;
  if (shift && draft.kind === 'arrow') {
    // Maj: fletxes rectes
    if (Math.abs(draft.x2 - draft.x1) > Math.abs(draft.y2 - draft.y1)) draft.y2 = draft.y1;
    else draft.x2 = draft.x1;
  }
  renderOverlay();
}

/** Rectangle de retall segons el que s'arrossega (nou, moure o una vora) i la proporció triada. */
function cropRectFor(d: NonNullable<typeof cropDrag>, p: { x: number; y: number }): Rect {
  const W = meta.width;
  const H = meta.height;
  const r = d.rect;
  if (d.mode === 'move') {
    const x = Math.max(0, Math.min(W - r.w, r.x + p.x - d.start.x));
    const y = Math.max(0, Math.min(H - r.h, r.y + p.y - d.start.y));
    return { x, y, w: r.w, h: r.h };
  }
  // Punt fix (ancoratge) i punt que es mou
  let ax: number, ay: number, mx: number, my: number;
  if (d.mode === 'new') {
    [ax, ay, mx, my] = [d.start.x, d.start.y, p.x, p.y];
  } else {
    const m = d.mode;
    ax = m.includes('w') ? r.x + r.w : r.x;
    ay = m.includes('n') ? r.y + r.h : r.y;
    mx = m.includes('w') || m.includes('e') ? Math.max(0, Math.min(W, (m.includes('w') ? r.x : r.x + r.w) + p.x - d.start.x)) : r.x + r.w;
    my = m.includes('n') || m.includes('s') ? Math.max(0, Math.min(H, (m.includes('n') ? r.y : r.y + r.h) + p.y - d.start.y)) : r.y + r.h;
    if (m === 'n' || m === 's') [ax, mx] = [r.x, r.x + r.w];
    if (m === 'e' || m === 'w') [ay, my] = [r.y, r.y + r.h];
  }
  let w = Math.abs(mx - ax);
  let h = Math.abs(my - ay);
  const sx = mx < ax ? -1 : 1;
  const sy = my < ay ? -1 : 1;
  if (cropRatio) {
    if (d.mode === 'n' || d.mode === 's') w = h * cropRatio;
    else h = w / cropRatio;
    // Que no surti de la captura
    const maxW = sx > 0 ? W - ax : ax;
    const maxH = sy > 0 ? H - ay : ay;
    const k = Math.min(1, maxW / Math.max(1, w), maxH / Math.max(1, h));
    w *= k;
    h *= k;
  }
  return { x: sx > 0 ? ax : ax - w, y: sy > 0 ? ay : ay - h, w, h };
}

function clampToCrop(p: { x: number; y: number }): { x: number; y: number } {
  const c = viewCrop();
  return { x: Math.max(c.x, Math.min(c.x + c.w, p.x)), y: Math.max(c.y, Math.min(c.y + c.h, p.y)) };
}

function bindSheet(): void {
  const sheet = $('sheet');
  const track = (e: PointerEvent) => {
    lastPointer = { x: e.clientX, y: e.clientY, shift: e.shiftKey };
    startAutoScroll();
  };
  // La roda del ratolí també desplaça mentre s'arrossega: es recalcula el punt
  $('scroll').addEventListener('scroll', () => {
    if (lastPointer && (draft || moving || cropDrag || breakDrag)) dragTo(lastPointer.x, lastPointer.y, lastPointer.shift);
  });

  sheet.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || busy) return;
    if ((e.target as HTMLElement).closest('.break-line, .text-editor')) return;
    const p = clampToCrop(point(e));
    if (tool === 'select') {
      const hit = (e.target as Element).closest('[data-id]') as Element | null;
      selected = hit ? hit.getAttribute('data-id') : null;
      renderToolOptions();
      renderOverlay();
      if (selected) {
        const a = edits.annotations.find((x) => x.id === selected)!;
        moving = { id: a.id, start: p, before: { ...a } };
        sheet.setPointerCapture(e.pointerId);
        track(e);
      }
      return;
    }
    if (tool === 'crop') {
      e.preventDefault();
      sheet.setPointerCapture(e.pointerId);
      const hit = (e.target as Element).closest('[data-crop]')?.getAttribute('data-crop');
      const base = edits.crop;
      if (hit && base) {
        cropDrag = { mode: hit, start: p, rect: { ...base } };
      } else {
        cropDrag = { mode: 'new', start: p, rect: { x: p.x, y: p.y, w: 0, h: 0 } };
        cropLive = { x: p.x, y: p.y, w: 0, h: 0 };
      }
      track(e);
      renderOverlay();
      return;
    }
    if (tool === 'text') {
      e.preventDefault();
      openTextEditor(p);
      return;
    }
    if (tool === 'step') {
      const n = Math.max(0, ...edits.annotations.filter((a) => a.kind === 'step').map((a) => a.n ?? 0)) + 1;
      addAnnotation({ id: uid(), kind: 'step', x1: p.x, y1: p.y, x2: p.x, y2: p.y, color: currentColor('step'), n, scale: annScale });
      return;
    }
    e.preventDefault();
    sheet.setPointerCapture(e.pointerId);
    draft = { kind: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
    track(e);
    renderOverlay();
  });

  sheet.addEventListener('pointermove', (e) => {
    if (!(moving || draft || cropDrag)) return;
    lastPointer = { x: e.clientX, y: e.clientY, shift: e.shiftKey };
    dragTo(e.clientX, e.clientY, e.shiftKey);
  });

  const end = () => {
    stopAutoScroll();
    if (cropDrag) {
      const r = cropLive;
      cropDrag = null;
      cropLive = null;
      const next = r && r.w > 16 && r.h > 16 ? clampRect(r) : null;
      if (next && !sameRect(next, edits.crop)) setCrop(isWhole(next) ? null : next);
      else renderOverlay();
      syncCropInputs();
      return;
    }
    if (moving) {
      const a = edits.annotations.find((x) => x.id === moving!.id);
      if (a && (a.x1 !== moving.before.x1 || a.y1 !== moving.before.y1)) {
        const patch = { x1: a.x1, x2: a.x2, y1: a.y1, y2: a.y2 };
        Object.assign(a, moving.before);
        changeAnnotation(a.id, patch);
      }
      moving = null;
      return;
    }
    if (!draft) return;
    const d = draft;
    draft = null;
    const r = { x: Math.min(d.x1, d.x2), y: Math.min(d.y1, d.y2), w: Math.abs(d.x2 - d.x1), h: Math.abs(d.y2 - d.y1) };
    if (d.kind === 'hide') {
      if (r.w > 3 && r.h > 3) addRedaction({ ...r, style: hideStyle });
      else renderOverlay();
    } else {
      const long = Math.hypot(d.x2 - d.x1, d.y2 - d.y1) > 8;
      if (long) addAnnotation({ id: uid(), kind: d.kind as AnnKind, x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2, color: currentColor(d.kind), ...(d.kind === 'highlight' ? {} : { scale: annScale }) });
      else renderOverlay();
    }
  };
  sheet.addEventListener('pointerup', end);
  sheet.addEventListener('pointercancel', end);

  sheet.addEventListener('dblclick', (e) => {
    const hit = (e.target as Element).closest('[data-id]');
    if (hit && tool === 'select') {
      const a = edits.annotations.find((x) => x.id === hit.getAttribute('data-id'));
      if (a?.kind === 'text') openTextEditor({ x: a.x1, y: a.y1 }, a);
      return;
    }
    if (view === 'pages' && tool === 'select') {
      const c = cropOf(prepared);
      const y = point(e).y - c.y;
      const breaks = currentBreaks();
      if (y > 20 && y < c.h - 20 && !breaks.some((b) => Math.abs(b - y) < 20)) setManualBreaks([...breaks, Math.round(y * 10) / 10]);
    }
  });
}

function openTextEditor(p: { x: number; y: number }, existing?: Annotation): void {
  // Una nota oberta es tanca (i es desa) amb el seu propi blur abans d'obrir-ne una altra
  const open = document.querySelector<HTMLTextAreaElement>('.text-editor');
  if (open) {
    open.blur();
    if (open.isConnected) open.remove();
  }
  const size = textSizeOf(existing ?? { scale: annScale } as Annotation, meta.width) * zoom;
  const ta = document.createElement('textarea');
  ta.className = 'text-editor';
  ta.value = existing?.text ?? '';
  ta.rows = 1;
  const inner = $('inner');
  ta.style.left = `${p.x * zoom}px`;
  ta.style.top = `${p.y * zoom}px`;
  ta.style.fontSize = `${size}px`;
  ta.style.color = existing?.color ?? currentColor('text');
  ta.placeholder = t('text_placeholder');
  inner.appendChild(ta);
  const fit = () => {
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`;
    ta.style.width = `${Math.max(120, Math.max(...ta.value.split('\n').map((l) => l.length)) * size * 0.62 + 24)}px`;
  };
  fit();
  let done = false;
  // Focus immediat: si no, les primeres lletres activarien les dreceres de les eines
  ta.focus();
  requestAnimationFrame(() => {
    if (!done && document.activeElement !== ta) ta.focus();
  });
  const finish = (save: boolean) => {
    if (done) return;
    done = true;
    const text = ta.value.replace(/\s+$/, '');
    if (ta.isConnected) ta.remove();
    if (!save) return;
    if (existing) {
      if (!text) deleteAnnotation(existing.id);
      else if (text !== existing.text) changeAnnotation(existing.id, { text });
    } else if (text) {
      addAnnotation({ id: uid(), kind: 'text', x1: p.x, y1: p.y, x2: p.x, y2: p.y, color: currentColor('text'), text, scale: annScale });
    }
  };
  ta.addEventListener('input', fit);
  ta.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') finish(false);
    else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      finish(true);
    }
  });
  ta.addEventListener('blur', () => finish(true));
  ta.addEventListener('pointerdown', (e) => e.stopPropagation());
}

/** Pulsacions seguides de les fletxes: es desfan de cop. */
let nudgeRun: { key: string; apply: (dx: number, dy: number, resize: boolean) => void; timer: number } | null = null;

/** Fletxes: mouen 1 px (o 10 amb Maj) l'element seleccionat o el retall; amb Alt, el retall canvia de mida. */
function nudge(key: string, step: number, resize: boolean): boolean {
  const dx = key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0;
  const dy = key === 'ArrowUp' ? -step : key === 'ArrowDown' ? step : 0;
  const target = selected ? `ann:${selected}` : tool === 'crop' && edits.crop ? 'crop' : '';
  if (!target) return false;
  if (!nudgeRun || nudgeRun.key !== target) {
    window.clearTimeout(nudgeRun?.timer);
    if (target === 'crop') {
      const before = edits.crop!;
      const breaksBefore = edits.manualBreaks;
      const state = { rect: { ...before } };
      commit({
        redo: () => {
          edits.crop = { ...state.rect };
          edits.manualBreaks = null;
        },
        undo: () => {
          edits.crop = before;
          edits.manualBreaks = breaksBefore;
        },
      });
      nudgeRun = {
        key: target,
        timer: 0,
        apply: (x, y, rs) => {
          const r = state.rect;
          state.rect = clampRect(rs ? { ...r, w: r.w + x, h: r.h + y } : { ...r, x: r.x + x, y: r.y + y });
          edits.crop = { ...state.rect };
          lastCrop = { ...state.rect };
          void chrome.storage.local.set({ [LAST_CROP_KEY]: lastCrop }).catch(() => undefined);
        },
      };
    } else {
      const id = selected!;
      const before = { ...edits.annotations.find((a) => a.id === id)! };
      const off = { x: 0, y: 0 };
      const place = () => {
        const a = edits.annotations.find((z) => z.id === id);
        if (a) Object.assign(a, { x1: before.x1 + off.x, x2: before.x2 + off.x, y1: before.y1 + off.y, y2: before.y2 + off.y });
      };
      commit({
        redo: place,
        undo: () => {
          const i = edits.annotations.findIndex((z) => z.id === id);
          if (i >= 0) edits.annotations[i] = { ...before };
        },
      });
      nudgeRun = {
        key: target,
        timer: 0,
        apply: (x, y) => {
          off.x += x;
          off.y += y;
          place();
        },
      };
    }
  }
  nudgeRun.apply(dx, dy, resize && target === 'crop');
  changed();
  if (target === 'crop') syncCropInputs();
  window.clearTimeout(nudgeRun.timer);
  nudgeRun.timer = window.setTimeout(() => (nudgeRun = null), 900);
  return true;
}

function bindKeys(): void {
  window.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
    } else if (mod && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      void doCopy();
    } else if (e.key.startsWith('Arrow') && !mod && nudge(e.key, e.shiftKey ? 10 : 1, e.altKey)) {
      e.preventDefault();
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
      e.preventDefault();
      deleteAnnotation(selected);
    } else if (e.key === 'Escape') {
      stopAutoScroll();
      cropDrag = null;
      cropLive = null;
      moving = null;
      draft = null;
      selected = null;
      setTool('select');
    } else if (!mod && !e.altKey) {
      const def = TOOLS.find((d) => d.short === e.key.toUpperCase());
      if (def) setTool(def.id);
    }
  });
}

// ─── Opcions ───────────────────────────────────────────────────────────────────────────────

function bindOptions(): void {
  const paper = $('paper') as HTMLSelectElement;
  const margins = $('margins') as HTMLSelectElement;
  const checks: Array<[string, keyof PdfOptions]> = [
    ['smart', 'smartBreaks'],
    ['header', 'header'],
    ['numbers', 'pageNumbers'],
    ['textLayer', 'textLayer'],
    ['lossless', 'lossless'],
    ['inkSaver', 'inkSaver'],
  ];
  const sync = () => {
    const o = settings.pdf;
    paper.value = o.paper;
    margins.value = o.margins;
    $('orientSeg').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.orient === o.orientation)));
    for (const [id, key] of checks) ($(id) as HTMLInputElement).checked = !!o[key];
    const cont = o.paper === 'continuous';
    for (const id of ['orientRow', 'marginRow', 'smartRow', 'headerRow', 'numbersRow']) $(id).hidden = cont;
    $('formatSeg').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.format === settings.imageFormat)));
    ($('imgSplit') as HTMLInputElement).checked = settings.imageSplit;
  };
  const update = async (patch: Partial<PdfOptions>) => {
    settings = await saveSettings({ pdf: { ...settings.pdf, ...patch } });
    sync();
    breaksCache = null;
    if (view !== 'pages' && ('paper' in patch || 'orientation' in patch || 'margins' in patch || 'smartBreaks' in patch)) $('viewSeg').querySelector<HTMLButtonElement>('[data-view="pages"]')!.click();
    else layout();
    updateSummaries();
  };
  paper.addEventListener('change', () => void update({ paper: paper.value as PdfOptions['paper'] }));
  margins.addEventListener('change', () => void update({ margins: margins.value as PdfOptions['margins'] }));
  $('orientSeg').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => void update({ orientation: b.dataset.orient as PdfOptions['orientation'] })));
  for (const [id, key] of checks) $(id).addEventListener('change', (e) => void update({ [key]: (e.target as HTMLInputElement).checked } as Partial<PdfOptions>));
  $('imgSplit').addEventListener('change', async (e) => {
    settings = await saveSettings({ imageSplit: (e.target as HTMLInputElement).checked });
    sync();
    updateSummaries();
  });
  $('formatSeg').querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
    b.addEventListener('click', async () => {
      settings = await saveSettings({ imageFormat: b.dataset.format as Settings['imageFormat'] });
      sync();
      updateSummaries();
    }),
  );
  sync();
}

function paperName(o: PdfOptions): string {
  if (o.paper === 'continuous') return t('paper_continuousShort');
  const name = o.paper === 'letter' ? t('paper_letter') : o.paper.toUpperCase();
  return `${name} ${t(o.orientation === 'portrait' ? 'orient_portraitShort' : 'orient_landscapeShort')}`;
}

function updateSummaries(): void {
  if (!meta) return;
  const c = cropOf(prepared);
  const pages = currentBreaks().length + 1;
  $('pdfSummary').textContent = `${paperName(settings.pdf)} · ${tn('pages', pages)}`;
  ($('pagesLabel') as HTMLElement).textContent = `${t('view_pages')} (${formatNumber(pages)})`;
  const fmt = settings.imageFormat === 'jpeg' ? 'JPG' : settings.imageFormat.toUpperCase();
  $('imgSummary').textContent = settings.imageSplit && pages > 1 ? `${fmt} · ${tn('pages', pages)}` : fmt;
  $('info').textContent = `${formatNumber(Math.round(c.w * comp.scale))} × ${formatNumber(Math.round(c.h * comp.scale))} px · ${formatDate(new Date(meta.createdAt), true)}`;
  const k = layoutFor(prepared, settings.pdf).k;
  // El consell de retallar apareix si el text quedaria petit al paper (menys d'un 55 % de la mida real)
  $('cropTip').hidden = settings.pdf.paper === 'continuous' || k / 0.75 > 0.55;
}

// ─── Desar ─────────────────────────────────────────────────────────────────────────────────

async function withBusy(label: string, fn: () => Promise<void>): Promise<void> {
  if (busy) return;
  busy = true;
  document.body.classList.add('busy');
  toast(label, 'info', 0);
  try {
    await fn();
  } catch (err) {
    console.error(err);
    toast(t('error_generic'), 'error', 5000);
  } finally {
    busy = false;
    document.body.classList.remove('busy');
  }
}

async function doCopy(): Promise<void> {
  await withBusy(t('working_copy'), async () => {
    const blob = clipboardImage(prepared);
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    toast(t('done_copy'));
  });
}

async function doImage(): Promise<void> {
  await withBusy(t('working_image'), async () => {
    const fmt = settings.imageFormat;
    const ext = fmt === 'jpeg' ? 'jpg' : fmt;
    if (settings.imageSplit) {
      const sheets = await exportSheetImages(prepared, currentBreaks(), fmt);
      if (sheets.length > 1) {
        sheets.forEach((b, i) => download(b, fileName(`${meta.title} - ${t('page_n', { n: i + 1 })}`, ext)));
        toast(t('done_imageSheets', { n: sheets.length }), 'info', 4000);
        return;
      }
    }
    const blobs = await exportImages(prepared, fmt);
    if (blobs.length === 1) download(blobs[0], fileName(meta.title, ext));
    else blobs.forEach((b, i) => download(b, fileName(`${meta.title} (${i + 1})`, ext)));
    toast(blobs.length === 1 ? t('done_image') : tn('done_imageParts', blobs.length));
  });
}

async function doPdf(): Promise<void> {
  await withBusy(t('working_pdf'), async () => {
    const blob = await exportPdf([prepared], settings.pdf, pdfLabels(), meta.title, (n, total) => toast(t('working_pdfPage', { n, total }), 'info', 0));
    download(blob, fileName(meta.title, 'pdf'));
    toast(t('done_pdf'));
  });
}

function pdfLabels() {
  return {
    date: formatDate(new Date(meta.createdAt), true),
    page: (n: number, total: number) => t('pdf_pageOf', { n, total }),
  };
}

// ─── Ajuda ─────────────────────────────────────────────────────────────────────────────────

function openHelp(): void {
  const d = $('helpDialog') as HTMLDialogElement;
  const tips: Array<[string, MsgKey]> = [
    ['crop', 'help_crop'],
    ['hide', 'help_hide'],
    ['arrow', 'help_annotate'],
    ['pages', 'help_pages'],
    ['pdf', 'help_pdf'],
    ['copy', 'help_copy'],
    ['keyboard', 'help_keys'],
  ];
  const version = chrome.runtime.getManifest().version;
  d.innerHTML = `<div class="modal-head"><h2>${escapeHtml(t('help_title'))}</h2><button class="btn ghost icon-only" type="button" data-close aria-label="${escapeHtml(t('close'))}">${icon('close', 18)}</button></div>
  <div class="modal-body"><ul class="tips">${tips.map(([ic, key]) => `<li><span class="badge">${icon(ic, 18)}</span><span>${escapeHtml(t(key))}</span></li>`).join('')}</ul>
  <div class="modal-foot"><span>Captura ${escapeHtml(version)}</span><a href="${HOME_URL}" target="_blank" rel="noopener">${escapeHtml(t('help_web'))}</a><a href="${SITE_URL}privadesa.html" target="_blank" rel="noopener">${escapeHtml(t('help_privacy'))}</a><a href="${FEEDBACK_URL}" target="_blank" rel="noopener">${escapeHtml(t('help_feedback'))}</a></div></div>`;
  d.querySelector('[data-close]')!.addEventListener('click', () => d.close());
  d.showModal();
}
