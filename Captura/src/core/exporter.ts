// SPDX-License-Identifier: AGPL-3.0-or-later
/** Exportació: imatge (PNG, JPG, WebP), porta-retalls i PDF (continu o en fulls DIN). */
import type { CaptureMeta, EditState, PdfOptions, Rect } from '../shared/types';
import { drawAnnotation } from './annotate';
import type { Composition } from './compose';
import { busyRuns, linesFromWords, paginate, type Interval } from './paginate';
import { MM, PAPER_PT, PdfWriter, helveticaWidth, toWinAnsi, type PdfLabel, type PdfLink, type PdfText } from './pdf';

export interface Prepared {
  meta: CaptureMeta;
  comp: Composition;
  edits: EditState;
}

/** Regió útil (amb el retall aplicat), en px CSS. */
export function cropOf(p: Prepared): Rect {
  return p.edits.crop ?? { x: 0, y: 0, w: p.meta.width, h: p.meta.height };
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Dibuixa la regió amb les anotacions en un canvas nou. Amb `invert`, els colors s'inverteixen (estalvi de tinta) menys les imatges. */
export function renderRegion(p: Prepared, src: Rect, outW: number, outH: number, bg = '#ffffff', invert = false): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(outW));
  canvas.height = Math.max(1, Math.round(outH));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  p.comp.draw(ctx, src, 0, 0, canvas.width, canvas.height);
  const k = canvas.width / src.w;
  if (invert) invertExceptMedia(canvas, p, src, k);
  for (const a of p.edits.annotations) drawAnnotation(ctx, a, p.meta.width, k, src.x, src.y);
  return canvas;
}

/** Fons fosc → fons blanc: inverteix la lluminositat i conserva el to dels colors. Les fotos i els vídeos queden igual. */
function invertExceptMedia(canvas: HTMLCanvasElement, p: Prepared, src: Rect, k: number): void {
  const ctx = canvas.getContext('2d')!;
  const keep: Array<{ x: number; y: number; data: ImageData }> = [];
  for (const m of p.meta.media ?? []) {
    if (!overlaps(m, src)) continue;
    const x = Math.max(0, Math.floor((m.x - src.x) * k));
    const y = Math.max(0, Math.floor((m.y - src.y) * k));
    const w = Math.min(canvas.width, Math.ceil((m.x + m.w - src.x) * k)) - x;
    const h = Math.min(canvas.height, Math.ceil((m.y + m.h - src.y) * k)) - y;
    // Una «imatge» que ocupa gairebé tot el full sol ser un fons, no una foto
    if (w <= 0 || h <= 0 || w * h > canvas.width * canvas.height * 0.85) continue;
    keep.push({ x, y, data: ctx.getImageData(x, y, w, h) });
  }
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  copy.getContext('2d')!.drawImage(canvas, 0, 0);
  ctx.save();
  // Inverteix la lluminositat i aclareix els grisos clars perquè el fons quedi ben blanc
  ctx.filter = 'invert(1) hue-rotate(180deg) contrast(1.15) brightness(1.1)';
  ctx.drawImage(copy, 0, 0);
  ctx.restore();
  copy.width = copy.height = 0;
  for (const z of keep) ctx.putImageData(z.data, z.x, z.y);
}

const darkCache = new WeakMap<Composition, { key: string; dark: boolean }>();

/** La part retallada és fosca (fons de color fosc): la lluminositat mitjana és baixa. */
export function isDark(p: Prepared): boolean {
  const c = cropOf(p);
  const key = `${c.x}|${c.y}|${c.w}|${c.h}`;
  const cached = darkCache.get(p.comp);
  if (cached?.key === key) return cached.dark;
  const w = 160;
  const h = Math.max(1, Math.min(2400, Math.round((c.h / c.w) * w)));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  p.comp.draw(ctx, c, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  const dark = sum / (data.length / 4) / 255 < 0.42;
  canvas.width = canvas.height = 0;
  darkCache.set(p.comp, { key, dark });
  return dark;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), type, quality));
}

const MAX_SIDE = 32000;
const MAX_IMAGE_AREA = 120_000_000;

/** Imatge sencera. Si és massa alta per a un sol fitxer, es divideix en parts. */
export async function exportImages(p: Prepared, format: 'png' | 'jpeg' | 'webp'): Promise<Blob[]> {
  const c = cropOf(p);
  const s = p.comp.scale;
  const pxW = c.w * s;
  const type = `image/${format}`;
  const quality = format === 'png' ? undefined : 0.92;
  const maxRowsPx = Math.min(MAX_SIDE, Math.floor(MAX_IMAGE_AREA / pxW));
  const partH = maxRowsPx / s; // px CSS per part
  const blobs: Blob[] = [];
  const breaks = c.h > partH ? smartBreaks(p, partH) : [];
  const edges = [0, ...breaks, c.h];
  for (let i = 0; i < edges.length - 1; i++) {
    const src = { x: c.x, y: c.y + edges[i], w: c.w, h: edges[i + 1] - edges[i] };
    const canvas = renderRegion(p, src, src.w * s, src.h * s);
    blobs.push(await toBlob(canvas, type, quality));
    canvas.width = canvas.height = 0;
  }
  return blobs;
}

/** Una imatge per full, tallada als mateixos llocs que els fulls del PDF. */
export async function exportSheetImages(p: Prepared, breaks: number[], format: 'png' | 'jpeg' | 'webp'): Promise<Blob[]> {
  const c = cropOf(p);
  const type = `image/${format}`;
  const quality = format === 'png' ? undefined : 0.92;
  const edges = [0, ...breaks.filter((b) => b > 0 && b < c.h), c.h];
  const blobs: Blob[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const src = { x: c.x, y: c.y + edges[i], w: c.w, h: edges[i + 1] - edges[i] };
    let s = p.comp.scale;
    if (src.h * s > MAX_SIDE) s = MAX_SIDE / src.h;
    const canvas = renderRegion(p, src, src.w * s, src.h * s);
    blobs.push(await toBlob(canvas, type, quality));
    canvas.width = canvas.height = 0;
  }
  return blobs;
}

/** Imatge per al porta-retalls (PNG; si és molt gran, es redueix). */
export async function clipboardImage(p: Prepared): Promise<Blob> {
  const c = cropOf(p);
  let s = p.comp.scale;
  if (c.h * s > MAX_SIDE) s = MAX_SIDE / c.h;
  if (c.w * c.h * s * s > MAX_IMAGE_AREA / 2) s = Math.sqrt(MAX_IMAGE_AREA / 2 / (c.w * c.h));
  const canvas = renderRegion(p, c, c.w * s, c.h * s);
  return toBlob(canvas, 'image/png');
}

// ─── Disseny de la pàgina ──────────────────────────────────────────────────────────────────

export interface Layout {
  pageW: number;
  pageH: number;
  margin: number;
  /** Punts per px CSS. */
  k: number;
  /** Alçada útil d'un full (px CSS). */
  pageCss: number;
  continuous: boolean;
}

const MARGIN_MM: Record<string, number> = { none: 0, narrow: 8, normal: 15 };
const MAX_PT = 14400; // límit de mida de pàgina dels lectors de PDF

export function layoutFor(p: Prepared, opts: PdfOptions): Layout {
  const c = cropOf(p);
  if (opts.paper === 'continuous') {
    const k = Math.min(0.75, MAX_PT / c.w);
    const pageCss = Math.min(c.h, MAX_PT / k);
    return { pageW: c.w * k, pageH: pageCss * k, margin: 0, k, pageCss, continuous: true };
  }
  const [w, h] = PAPER_PT[opts.paper] ?? PAPER_PT.a4;
  const pageW = opts.orientation === 'landscape' ? h : w;
  const pageH = opts.orientation === 'landscape' ? w : h;
  const margin = (MARGIN_MM[opts.margins] ?? 8) * MM;
  const k = (pageW - margin * 2) / c.w;
  const pageCss = (pageH - margin * 2) / k;
  return { pageW, pageH, margin, k, pageCss, continuous: false };
}

/** Clau que identifica la configuració de paper (els salts fets a mà només valen per a aquesta). */
export function layoutKey(p: Prepared, opts: PdfOptions): string {
  const c = cropOf(p);
  return [opts.paper, opts.orientation, opts.margins, Math.round(c.x), Math.round(c.y), Math.round(c.w), Math.round(c.h)].join('|');
}

// ─── Salts de pàgina ───────────────────────────────────────────────────────────────────────

const busyCache = new WeakMap<Composition, { key: string; runs: Interval[] }>();

/** Trams ocupats segons la imatge (en px CSS dins del retall). */
function imageBusy(p: Prepared, c: Rect): Interval[] {
  const key = `${c.x}|${c.y}|${c.w}|${c.h}|${p.edits.redactions.length}`;
  const cached = busyCache.get(p.comp);
  if (cached?.key === key) return cached.runs;
  const aw = Math.max(1, Math.min(700, Math.round(c.w)));
  const chunk = 3000;
  const runs: Interval[] = [];
  const canvas = document.createElement('canvas');
  canvas.width = aw;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  for (let y = 0; y < c.h; y += chunk) {
    const h = Math.min(chunk, c.h - y);
    canvas.height = Math.max(1, Math.round(h));
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, aw, canvas.height);
    p.comp.draw(ctx, { x: c.x, y: c.y + y, w: c.w, h }, 0, 0, aw, canvas.height);
    const data = ctx.getImageData(0, 0, aw, canvas.height).data;
    for (const [a, b] of busyRuns(data, aw, canvas.height)) runs.push([a + y, b + y]);
  }
  canvas.width = canvas.height = 0;
  busyCache.set(p.comp, { key, runs });
  return runs;
}

/** Salts intel·ligents per a una alçada de full donada (px CSS). */
export function smartBreaks(p: Prepared, pageCss: number): number[] {
  const c = cropOf(p);
  const inside = (iv: Interval): Interval | null => {
    const a = iv[0] - c.y;
    const b = iv[1] - c.y;
    if (b <= 0 || a >= c.h) return null;
    return [Math.max(0, a), Math.min(c.h, b)];
  };
  const words = p.meta.words.filter((w) => w.x + w.w > c.x && w.x < c.x + c.w);
  const forbidden: Interval[] = [];
  for (const iv of linesFromWords(words)) {
    const r = inside(iv);
    if (r) forbidden.push(r);
  }
  for (const iv of p.meta.hints.blocks) {
    const r = inside(iv);
    if (r) forbidden.push(r);
  }
  for (const iv of imageBusy(p, c)) if (iv[1] - iv[0] < pageCss * 0.5) forbidden.push(iv);
  const heads = p.meta.hints.heads.map(inside).filter((x): x is Interval => !!x);
  return paginate({ total: c.h, pageH: pageCss, forbidden, heads });
}

export function uniformBreaks(total: number, pageCss: number): number[] {
  const out: number[] = [];
  for (let y = pageCss; y < total - 0.5; y += pageCss) out.push(Math.round(y * 10) / 10);
  return out;
}

/** Salts definitius: els fets a mà (si són d'aquesta configuració), els intel·ligents o els uniformes. */
export function breaksFor(p: Prepared, opts: PdfOptions): number[] {
  const layout = layoutFor(p, opts);
  const c = cropOf(p);
  if (p.edits.manualBreaks && p.edits.manualBreaks.key === layoutKey(p, opts)) return p.edits.manualBreaks.breaks.filter((b) => b > 0 && b < c.h);
  if (layout.continuous) return c.h > layout.pageCss + 0.5 ? smartBreaks(p, layout.pageCss) : [];
  return opts.smartBreaks ? smartBreaks(p, layout.pageCss) : uniformBreaks(c.h, layout.pageCss);
}

// ─── PDF ───────────────────────────────────────────────────────────────────────────────────

async function encodeImage(canvas: HTMLCanvasElement, lossless: boolean): Promise<{ kind: 'jpeg' | 'flate'; data: Uint8Array }> {
  if (!lossless) {
    const blob = await toBlob(canvas, 'image/jpeg', 0.9);
    return { kind: 'jpeg', data: new Uint8Array(await blob.arrayBuffer()) };
  }
  const { width, height } = canvas;
  const rgba = canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
  const rgb = new Uint8Array(width * height * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
    rgb[j] = rgba[i];
    rgb[j + 1] = rgba[i + 1];
    rgb[j + 2] = rgba[i + 2];
  }
  const stream = new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'));
  return { kind: 'flate', data: new Uint8Array(await new Response(stream).arrayBuffer()) };
}

function fitText(text: string, size: number, maxW: number): string {
  if (helveticaWidth(toWinAnsi(text), size) <= maxW) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (helveticaWidth(toWinAnsi(text.slice(0, mid) + '…'), size) <= maxW) lo = mid;
    else hi = mid - 1;
  }
  return text.slice(0, lo) + '…';
}

export interface PdfLabels {
  date: string;
  page: (n: number, total: number) => string;
}

const MAX_PAGE_PX_W = 2480; // ~300 ppp en DIN A4

/** Afegeix una captura al PDF. Retorna el nombre de fulls afegits. */
export async function addToPdf(pdf: PdfWriter, p: Prepared, opts: PdfOptions, labels: PdfLabels, onPage?: (n: number, total: number) => void): Promise<number> {
  const c = cropOf(p);
  const layout = layoutFor(p, opts);
  const breaks = breaksFor(p, opts);
  const edges = [0, ...breaks, c.h];
  const total = edges.length - 1;
  const redactions = p.edits.redactions;
  const hiddenBy = (r: Rect) => redactions.some((z) => overlaps(r, z));
  const outScale = Math.min(p.comp.scale, (layout.continuous ? 3000 : MAX_PAGE_PX_W) / c.w);
  const invert = !!opts.inkSaver && isDark(p);
  const { margin } = layout;
  for (let i = 0; i < total; i++) {
    const y0 = edges[i];
    const y1 = edges[i + 1];
    const src = { x: c.x, y: c.y + y0, w: c.w, h: y1 - y0 };
    const canvas = renderRegion(p, src, src.w * outScale, src.h * outScale, '#ffffff', invert);
    const img = await encodeImage(canvas, opts.lossless);
    const imgPx = { w: canvas.width, h: canvas.height };
    canvas.width = canvas.height = 0;
    const pageH = layout.continuous ? src.h * layout.k : layout.pageH;
    const pageW = layout.pageW;
    // Un full fet a mà més alt del compte es redueix perquè hi càpiga sencer
    const k = layout.continuous ? layout.k : Math.min(layout.k, (pageH - margin * 2) / src.h);
    const ox = layout.continuous ? 0 : margin + (pageW - margin * 2 - src.w * k) / 2;
    const oy = layout.continuous ? 0 : margin;
    const mapX = (x: number) => ox + (x - c.x) * k;
    const mapY = (y: number) => oy + (y - src.y) * k;
    const texts: PdfText[] = [];
    if (opts.textLayer) {
      for (const w of p.meta.words) {
        const cy = w.y + w.h / 2;
        if (cy < src.y || cy >= src.y + src.h || w.x + w.w / 2 < c.x || w.x + w.w / 2 > c.x + c.w) continue;
        if (hiddenBy(w)) continue;
        texts.push({ x: mapX(w.x), y: mapY(w.y), w: w.w * k, h: w.h * k, text: w.t });
      }
    }
    const links: PdfLink[] = [];
    for (const l of p.meta.links) {
      const cy = l.y + l.h / 2;
      if (cy < src.y || cy >= src.y + src.h || l.x + l.w / 2 < c.x || l.x + l.w / 2 > c.x + c.w) continue;
      if (hiddenBy(l)) continue;
      links.push({ x: mapX(l.x), y: mapY(l.y), w: l.w * k, h: l.h * k, url: l.href });
    }
    const lbls: PdfLabel[] = [];
    if (!layout.continuous && margin >= 6 * MM) {
      const size = Math.min(7.5, margin * 0.32);
      const usable = pageW - margin * 2;
      if (opts.header) {
        const base = margin * 0.62;
        const dateW = helveticaWidth(toWinAnsi(labels.date), size) + 12;
        lbls.push({ x: margin, y: base, size, text: fitText(p.meta.title, size, usable - dateW) });
        lbls.push({ x: pageW - margin, y: base, size, text: labels.date, align: 'right' });
      }
      const foot = pageH - margin * 0.42;
      const pageText = labels.page(i + 1, total);
      const pageTextW = opts.pageNumbers ? helveticaWidth(toWinAnsi(pageText), size) + 12 : 0;
      if (opts.header) lbls.push({ x: margin, y: foot, size, text: fitText(p.meta.url, size, usable - pageTextW) });
      if (opts.pageNumbers) lbls.push({ x: pageW - margin, y: foot, size, text: pageText, align: 'right' });
      if (opts.header && p.meta.url) links.push({ x: margin, y: foot - size, w: usable - pageTextW, h: size * 1.3, url: p.meta.url });
    }
    pdf.addPage({
      width: pageW,
      height: pageH,
      image: { img: { ...img, pxW: imgPx.w, pxH: imgPx.h }, x: ox, y: oy, w: src.w * k, h: src.h * k },
      texts,
      labels: lbls,
      links,
    });
    onPage?.(i + 1, total);
    await new Promise((r) => setTimeout(r, 0));
  }
  return total;
}

export async function exportPdf(items: Prepared[], opts: PdfOptions, labels: PdfLabels, title: string, onPage?: (n: number, total: number) => void): Promise<Blob> {
  const pdf = new PdfWriter(title);
  for (const p of items) await addToPdf(pdf, p, opts, labels, onPage);
  return pdf.finish();
}

/** Nom de fitxer segur a partir del títol de la pàgina. */
export function fileName(title: string, ext: string, date = new Date()): string {
  const base = (title || 'Captura')
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .trim();
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
  return `${base || 'Captura'} - ${stamp}.${ext}`;
}

export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

