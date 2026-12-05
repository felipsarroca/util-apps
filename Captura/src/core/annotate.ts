// SPDX-License-Identifier: AGPL-3.0-or-later
/** Dibuix de les anotacions (fletxes, rectangles, ressaltats, textos i números de pas). */
import type { Annotation } from '../shared/types';

export const COLORS = ['#e11d48', '#f59e0b', '#16a34a', '#2563eb', '#111827'];
export const HIGHLIGHT = '#fde047';

/** Gruix del traç (px CSS) segons l'amplada de la captura, perquè es vegi bé en qualsevol mida. */
export function strokeFor(width: number): number {
  return Math.max(3, Math.min(8, Math.round(width / 320)));
}

export function textSizeFor(width: number): number {
  return Math.max(16, Math.min(40, Math.round(width / 55)));
}

/** Gruix del traç d'una anotació, amb la mida triada (Fi, Normal, Gruixut). */
export function strokeOf(a: Annotation, width: number): number {
  return (a.size ?? strokeFor(width)) * (a.scale ?? 1);
}

/** Mida del text (i dels números de pas) d'una anotació, amb la mida triada. */
export function textSizeOf(a: Annotation, width: number): number {
  return textSizeFor(width) * (a.scale ?? 1);
}

export function normRect(a: Annotation): { x: number; y: number; w: number; h: number } {
  return { x: Math.min(a.x1, a.x2), y: Math.min(a.y1, a.y2), w: Math.abs(a.x2 - a.x1), h: Math.abs(a.y2 - a.y1) };
}

/** Punts de la punta de fletxa. */
export function arrowHead(a: Annotation, stroke: number): Array<[number, number]> {
  const ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
  const len = stroke * 4.2;
  const spread = Math.PI / 7;
  return [
    [a.x2, a.y2],
    [a.x2 - len * Math.cos(ang - spread), a.y2 - len * Math.sin(ang - spread)],
    [a.x2 - len * Math.cos(ang + spread), a.y2 - len * Math.sin(ang + spread)],
  ];
}

/**
 * Dibuixa una anotació al canvas. (ox, oy) és l'origen de la regió en px CSS i k els px de destí per px CSS.
 */
export function drawAnnotation(ctx: CanvasRenderingContext2D, a: Annotation, width: number, k: number, ox: number, oy: number): void {
  const X = (x: number) => (x - ox) * k;
  const Y = (y: number) => (y - oy) * k;
  const sw = strokeOf(a, width);
  const stroke = sw * k;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (a.kind) {
    case 'rect': {
      const r = normRect(a);
      ctx.strokeStyle = a.color;
      ctx.lineWidth = stroke;
      ctx.strokeRect(X(r.x), Y(r.y), r.w * k, r.h * k);
      break;
    }
    case 'highlight': {
      const r = normRect(a);
      ctx.globalAlpha = 0.38;
      ctx.fillStyle = a.color;
      ctx.fillRect(X(r.x), Y(r.y), r.w * k, r.h * k);
      break;
    }
    case 'arrow': {
      const head = arrowHead(a, sw);
      ctx.strokeStyle = a.color;
      ctx.fillStyle = a.color;
      ctx.lineWidth = stroke;
      const ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
      const back = sw * 3;
      ctx.beginPath();
      ctx.moveTo(X(a.x1), Y(a.y1));
      ctx.lineTo(X(a.x2 - back * Math.cos(ang)), Y(a.y2 - back * Math.sin(ang)));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(X(head[0][0]), Y(head[0][1]));
      ctx.lineTo(X(head[1][0]), Y(head[1][1]));
      ctx.lineTo(X(head[2][0]), Y(head[2][1]));
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'text': {
      const size = textSizeOf(a, width) * k;
      ctx.font = `700 ${size}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
      ctx.textBaseline = 'top';
      const lines = (a.text ?? '').split('\n');
      ctx.lineWidth = Math.max(2, size * 0.18);
      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = a.color;
      lines.forEach((line, i) => {
        ctx.strokeText(line, X(a.x1), Y(a.y1) + i * size * 1.2);
        ctx.fillText(line, X(a.x1), Y(a.y1) + i * size * 1.2);
      });
      break;
    }
    case 'step': {
      const r = textSizeOf(a, width) * 0.85 * k;
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(X(a.x1), Y(a.y1), r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.14);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${r * 1.15}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(a.n ?? 1), X(a.x1), Y(a.y1) + r * 0.05);
      break;
    }
  }
  ctx.restore();
}
