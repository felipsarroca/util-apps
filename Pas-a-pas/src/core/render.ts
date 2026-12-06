// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Dibuixa la imatge final d'un pas a partir de la captura: enquadrament (sencer, ampliat o triat a mà),
 * zones amagades (difuminades de manera irreversible) i marca del lloc on s'ha fet clic.
 * El mateix resultat es fa servir a l'editor, a la presentació i a totes les exportacions.
 */
import type { Annotation, ImageMode, Rect, Step } from '../shared/types';

export interface RenderOpts {
  mode: ImageMode;
  showMark: boolean;
  color: string;
  /** Amplada màxima de la imatge resultant (px reals). */
  maxWidth?: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Element destacat del pas: la marca dibuixada a mà o la caixa de l'element tocat. */
export function focusOf(step: Step): Rect | undefined {
  if (step.edits?.mark) return step.edits.mark;
  if (step.box) return step.box;
  if (step.point) return { x: step.point.x - 20, y: step.point.y - 20, w: 40, h: 40 };
  return undefined;
}

/** Requadre que inclou totes les indicacions dibuixades (amb marge per als números i els textos). */
export function annotBounds(annots: Annotation[] | undefined): Rect | undefined {
  if (!annots?.length) return undefined;
  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;
  const add = (x: number, y: number) => {
    x1 = Math.min(x1, x);
    y1 = Math.min(y1, y);
    x2 = Math.max(x2, x);
    y2 = Math.max(y2, y);
  };
  for (const a of annots) {
    if (a.kind === 'box') {
      add(a.x, a.y);
      add(a.x + a.w, a.y + a.h);
    } else if (a.kind === 'arrow') {
      add(a.x1, a.y1);
      add(a.x2, a.y2);
    } else {
      const tw = a.text ? Math.min(420, a.text.length * 10.5 + 26) : 0;
      add(a.x - 20, a.y - 20);
      add(a.x + 20 + tw, a.y + 20);
    }
  }
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

const union = (a: Rect, b: Rect): Rect => {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
};

/** Part de la captura que es mostra (px CSS de la finestra). */
export function regionFor(step: Step, mode: ImageMode): Rect {
  const vw = step.vw || 1280;
  const vh = step.vh || 720;
  const full = { x: 0, y: 0, w: vw, h: vh };
  if (step.edits?.crop) return step.edits.crop;
  // Si s'hi han dibuixat indicacions, la imatge ampliada les ha d'incloure totes
  const marks = annotBounds(step.edits?.annots);
  const auto = focusOf(step);
  const focus = auto && marks ? union(auto, marks) : (auto ?? marks);
  if (mode === 'full' || step.edits?.full || !focus || step.kind === 'open' || step.kind === 'switch' || step.kind === 'capture') return full;
  const ratio = 16 / 9;
  let w = Math.max(focus.w * 2.6, focus.h * 2.6 * ratio, 620);
  let h = w / ratio;
  if (focus.h * 1.5 > h) {
    h = focus.h * 1.5;
    w = h * ratio;
  }
  if (w >= vw * 0.85 || h >= vh * 0.92) return full;
  const cx = focus.x + focus.w / 2;
  const cy = focus.y + focus.h / 2;
  return {
    x: Math.round(clamp(cx - w / 2, 0, vw - w)),
    y: Math.round(clamp(cy - h / 2, 0, vh - h)),
    w: Math.round(w),
    h: Math.round(h),
  };
}

type Canvas = OffscreenCanvas | HTMLCanvasElement;
type Ctx = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

function makeCanvas(w: number, h: number): Canvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Difumina una zona de manera irreversible: primer es redueix moltíssim (el text que hi havia es perd)
 * i després s'amplia suaument i s'hi aplica un desenfocament, perquè quedi borrosa i no a blocs.
 */
function blurZone(ctx: Ctx, src: Canvas, r: Rect): void {
  const x = Math.max(0, Math.floor(r.x));
  const y = Math.max(0, Math.floor(r.y));
  const w = Math.min(src.width - x, Math.ceil(r.w));
  const h = Math.min(src.height - y, Math.ceil(r.h));
  if (w <= 0 || h <= 0) return;
  const f = Math.max(12, Math.min(w, h) / 3);
  const sw = Math.max(1, Math.round(w / f));
  const sh = Math.max(1, Math.round(h / f));
  const tiny = makeCanvas(sw, sh);
  const tctx = tiny.getContext('2d') as Ctx;
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(src as CanvasImageSource, x, y, w, h, 0, 0, sw, sh);
  // Ampliació suau amb marge, perquè el desenfocament no aclareixi les vores
  const pad = Math.ceil(f);
  const mid = makeCanvas(w + 2 * pad, h + 2 * pad);
  const mctx = mid.getContext('2d') as Ctx;
  mctx.imageSmoothingEnabled = true;
  mctx.imageSmoothingQuality = 'high';
  mctx.drawImage(tiny as CanvasImageSource, 0, 0, sw, sh, 0, 0, w + 2 * pad, h + 2 * pad);
  mctx.drawImage(tiny as CanvasImageSource, 0, 0, sw, sh, pad, pad, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.filter = `blur(${Math.round(f / 2.5)}px)`;
  ctx.drawImage(mid as CanvasImageSource, x - pad, y - pad);
  ctx.restore();
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function hexToRgba(hex: string, a: number): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return `rgba(124,58,237,${a})`;
  return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})`;
}

/** Dibuixa la marca: un requadre arrodonit al voltant de l'element o, si l'element és molt gran, un cercle al punt del clic. */
function drawMark(ctx: Ctx, step: Step, s: number, color: string): void {
  const vw = step.vw || 1280;
  const vh = step.vh || 720;
  const manual = step.edits?.mark;
  const box = manual ?? step.box;
  const big = !manual && box && box.w * box.h > vw * vh * 0.3;
  const line = Math.max(2.5, 3 * s);
  if ((!box || big) && step.point) {
    const r = 22 * s;
    const cx = step.point.x * s;
    const cy = step.point.y * s;
    ctx.beginPath();
    ctx.arc(cx, cy, r + line * 2.2, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(color, 0.18);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = line;
    ctx.strokeStyle = color;
    ctx.stroke();
    return;
  }
  if (!box) return;
  const pad = 4 * s;
  const x = box.x * s - pad;
  const y = box.y * s - pad;
  const w = box.w * s + pad * 2;
  const h = box.h * s + pad * 2;
  const radius = Math.min(10 * s, Math.min(w, h) / 2);
  ctx.save();
  roundRect(ctx, x - line * 1.5, y - line * 1.5, w + line * 3, h + line * 3, radius + line * 1.5);
  ctx.lineWidth = line * 2;
  ctx.strokeStyle = hexToRgba(color, 0.22);
  ctx.stroke();
  roundRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = hexToRgba(color, 0.08);
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.restore();
}

/** Mides de les indicacions (px CSS de la captura). */
const ANN = { line: 4, arrow: 5, head: 22, r: 17, font: 18, pad: 8 };

/**
 * Dibuixa les indicacions al llenç de treball (escala `s`, px reals per px CSS):
 * requadres i fletxes del color de la guia, números en un cercle i textos en una etiqueta.
 */
export function drawAnnots(ctx: Ctx, annots: Annotation[], s: number, color: string): void {
  const font = (w: number) => `${w} ${ANN.font * s}px Inter, system-ui, "Segoe UI", Roboto, Arial, sans-serif`;
  const label = (x: number, y: number, text: string, solid: boolean) => {
    ctx.font = font(700);
    const tw = ctx.measureText(text).width;
    const h = (ANN.font + ANN.pad * 2 - 2) * s;
    const w = tw + ANN.pad * 2 * s;
    roundRect(ctx, x, y - h / 2, w, h, 7 * s);
    ctx.fillStyle = solid ? color : 'rgba(255,255,255,0.96)';
    ctx.shadowColor = 'rgba(15,23,42,0.28)';
    ctx.shadowBlur = 6 * s;
    ctx.fill();
    ctx.shadowBlur = 0;
    if (!solid) {
      ctx.lineWidth = 2 * s;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    ctx.fillStyle = solid ? '#fff' : '#111827';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + ANN.pad * s, y + 0.5 * s);
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const a of annots) {
    if (a.kind === 'box') {
      roundRect(ctx, a.x * s, a.y * s, a.w * s, a.h * s, 6 * s);
      ctx.lineWidth = ANN.line * s * 2.2;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.stroke();
      ctx.lineWidth = ANN.line * s;
      ctx.strokeStyle = color;
      ctx.stroke();
    } else if (a.kind === 'arrow') {
      const ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
      const hl = ANN.head * s;
      const ex = a.x2 * s - Math.cos(ang) * hl * 0.6;
      const ey = a.y2 * s - Math.sin(ang) * hl * 0.6;
      const head = () => {
        ctx.beginPath();
        ctx.moveTo(a.x2 * s, a.y2 * s);
        ctx.lineTo(a.x2 * s - Math.cos(ang - 0.45) * hl, a.y2 * s - Math.sin(ang - 0.45) * hl);
        ctx.lineTo(a.x2 * s - Math.cos(ang + 0.45) * hl, a.y2 * s - Math.sin(ang + 0.45) * hl);
        ctx.closePath();
      };
      for (const [w, c] of [[ANN.arrow * 2.2, 'rgba(255,255,255,0.75)'], [ANN.arrow, color]] as Array<[number, string]>) {
        ctx.beginPath();
        ctx.moveTo(a.x1 * s, a.y1 * s);
        ctx.lineTo(ex, ey);
        ctx.lineWidth = w * s;
        ctx.strokeStyle = c;
        ctx.stroke();
        head();
        ctx.lineWidth = (w - ANN.arrow) * s;
        ctx.fillStyle = c;
        if (w > ANN.arrow) ctx.stroke();
        ctx.fill();
      }
    } else if (a.kind === 'num') {
      const r = ANN.r * s;
      ctx.beginPath();
      ctx.arc(a.x * s, a.y * s, r + 2.5 * s, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.shadowColor = 'rgba(15,23,42,0.3)';
      ctx.shadowBlur = 6 * s;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(a.x * s, a.y * s, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.font = font(800);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(a.n), a.x * s, a.y * s + 0.5 * s);
      ctx.textAlign = 'left';
      if (a.text) label(a.x * s + r + 6 * s, a.y * s, a.text, false);
    } else if (a.text) label(a.x * s, a.y * s, a.text, true);
  }
  ctx.restore();
}

/** Imatge final del pas. Torna null si el pas no té captura. */
export async function renderStep(step: Step, blob: Blob, opts: RenderOpts): Promise<Canvas> {
  const bmp = await createImageBitmap(blob);
  const vw = step.vw || bmp.width;
  const s = bmp.width / vw;
  // 1. Captura sencera amb les zones amagades i la marca
  const work = makeCanvas(bmp.width, bmp.height);
  const ctx = work.getContext('2d') as Ctx;
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  for (const h of step.edits?.hides ?? []) blurZone(ctx, work, { x: h.x * s, y: h.y * s, w: h.w * s, h: h.h * s });
  if (opts.showMark && !step.edits?.noMark && step.kind !== 'open' && step.kind !== 'switch' && step.kind !== 'capture') drawMark(ctx, step, s, opts.color);
  if (step.edits?.annots?.length) drawAnnots(ctx, step.edits.annots, s, opts.color);
  // 2. Enquadrament i mida final
  const reg = regionFor(step, opts.mode);
  const sx = clamp(reg.x * s, 0, work.width - 1);
  const sy = clamp(reg.y * s, 0, work.height - 1);
  const sw = clamp(reg.w * s, 1, work.width - sx);
  const sh = clamp(reg.h * s, 1, work.height - sy);
  const k = opts.maxWidth && sw > opts.maxWidth ? opts.maxWidth / sw : 1;
  const out = makeCanvas(Math.round(sw * k), Math.round(sh * k));
  const octx = out.getContext('2d') as Ctx;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(work as CanvasImageSource, sx, sy, sw, sh, 0, 0, out.width, out.height);
  return out;
}

export async function canvasToBlob(c: Canvas, type = 'image/jpeg', quality = 0.88): Promise<Blob> {
  if ('convertToBlob' in c) return c.convertToBlob({ type, quality });
  return new Promise((resolve, reject) => (c as HTMLCanvasElement).toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), type, quality));
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
