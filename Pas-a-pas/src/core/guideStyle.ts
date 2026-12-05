// SPDX-License-Identifier: AGPL-3.0-or-later
/** Elements comuns del disseny de les guies (editor, pàgina web i documents). */
import type { Guide, Step } from '../shared/types';
import { hostOf } from './describe';

/** Icona de cada tipus d'acció (noms de `shared/icons`). */
export function kindIcon(step: Step): string {
  switch (step.kind) {
    case 'open': return 'globe';
    case 'click': return 'pointer';
    case 'type': case 'key': return 'keyboard';
    case 'select': return 'list';
    case 'check': case 'uncheck': return 'checkbox';
    case 'switch': return 'tabs';
    case 'capture': return 'camera';
    default: return 'text';
  }
}

/** Web de cada pas: la del mateix pas o, si no en té, la de l'últim pas que en tenia. */
export function hostsOf(guide: Guide): Map<string, string> {
  const out = new Map<string, string>();
  let last = '';
  for (const s of guide.steps) {
    const h = hostOf(s.url);
    if (h) last = h;
    if (last) out.set(s.id, last);
  }
  return out;
}

/** Color fosc del degradat de la capçalera, en CSS. */
export const deepCss = (c: string) => `color-mix(in srgb, ${c} 58%, #1b1034)`;

/** Il·lustració de la capçalera: una escala que puja fins a una bandera, amb els passos marcats. */
export const COVER_ART = `<svg class="cover-art" viewBox="0 0 300 160" aria-hidden="true">
  <path d="M0 160V132h60V104h60V76h60V48h120v112z" fill="#fff" fill-opacity=".1"/>
  <path d="M8 132h52V104h60V76h60V48h52" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2" stroke-dasharray="1 8" stroke-linecap="round"/>
  <g fill="#fff"><circle cx="30" cy="120" r="5.5" fill-opacity=".35"/><circle cx="90" cy="92" r="5.5" fill-opacity=".5"/><circle cx="150" cy="64" r="5.5" fill-opacity=".65"/><circle cx="210" cy="36" r="5.5" fill-opacity=".8"/></g>
  <path d="M262 48V8" stroke="#fff" stroke-opacity=".9" stroke-width="3" stroke-linecap="round"/>
  <path d="M263.5 9.5l25 8.5-25 8.5z" fill="#fff" fill-opacity=".9"/>
</svg>`;
