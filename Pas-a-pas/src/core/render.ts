// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Dibuixa la imatge final d'un pas a partir de la captura: enquadrament (sencer, ampliat o triat a mà),
 * zones amagades (difuminades de manera irreversible) i marca del lloc on s'ha fet clic.
 * El mateix resultat es fa servir a l'editor, a la presentació i a totes les exportacions.
 */
import type { ImageMode, Rect, Step } from '../shared/types';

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

/** Part de la captura que es mostra (px CSS de la finestra). */
export function regionFor(step: Step, mode: ImageMode): Rect {
  const vw = step.vw || 1280;
  const vh = step.vh || 720;
  const full = { x: 0, y: 0, w: vw, h: vh };
  if (step.edits?.crop) return step.edits.crop;
  const focus = focusOf(step);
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
