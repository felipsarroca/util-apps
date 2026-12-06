// SPDX-License-Identifier: AGPL-3.0-or-later
/** Busca a la part visible de la pàgina les dades personals (vegeu core/personal.ts) i en torna les caixes. */
import { personalSpans } from '../core/personal';
import type { Rect } from '../shared/types';
import { isSensitive } from './inspect';

const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
const MAX = 40;

export function findPersonal(): Rect[] {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const out: Rect[] = [];
  const add = (r: DOMRect | Rect, pad = 2) => {
    const x1 = Math.max(0, ('left' in r ? r.left : r.x) - pad);
    const y1 = Math.max(0, ('top' in r ? r.top : r.y) - pad);
    const x2 = Math.min(vw, ('left' in r ? r.right : r.x + r.w) + pad);
    const y2 = Math.min(vh, ('top' in r ? r.bottom : r.y + r.h) + pad);
    if (x2 - x1 < 4 || y2 - y1 < 4) return;
    const box = { x: Math.round(x1), y: Math.round(y1), w: Math.round(x2 - x1), h: Math.round(y2 - y1) };
    // Les caixes que es toquen (un correu partit en dues línies, per exemple) es queden separades; les repetides, no
    if (!out.some((o) => Math.abs(o.x - box.x) < 3 && Math.abs(o.y - box.y) < 3 && Math.abs(o.w - box.w) < 3)) out.push(box);
  };
  const t0 = performance.now();
  try {
    // 1. Text visible
    const walker = document.createTreeWalker(document.body ?? document.documentElement, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (!(p instanceof HTMLElement) || SKIP.has(p.tagName)) return NodeFilter.FILTER_REJECT;
        const v = n.nodeValue;
        return v && /[@\d]/.test(v) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const range = document.createRange();
    let count = 0;
    for (let n = walker.nextNode(); n && out.length < MAX; n = walker.nextNode()) {
      if (++count > 6000 || performance.now() - t0 > 40) break;
      const spans = personalSpans(n.nodeValue!);
      if (!spans.length) continue;
      const pr = n.parentElement!.getBoundingClientRect();
      if (pr.bottom < 0 || pr.top > vh || pr.right < 0 || pr.left > vw || pr.width === 0) continue;
      for (const [a, b] of spans) {
        range.setStart(n, a);
        range.setEnd(n, b);
        for (const r of range.getClientRects()) if (r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw) add(r);
      }
    }
    // 2. Camps de formulari amb dades (correu, telèfon, DNI...), excepte les contrasenyes, que ja surten amb punts
    for (const el of document.querySelectorAll<HTMLInputElement>('input:not([type=hidden]):not([type=password]):not([type=checkbox]):not([type=radio])')) {
      if (out.length >= MAX || performance.now() - t0 > 60) break;
      if (!el.value.trim()) continue;
      if (!isSensitive(el) && !personalSpans(el.value).length) continue;
      const r = el.getBoundingClientRect();
      if (r.width && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw) add(r, 0);
    }
  } catch {
    /* Una pàgina estranya no ha d'aturar la gravació */
  }
  return out;
}
