// SPDX-License-Identifier: AGPL-3.0-or-later
/** Elements comuns del disseny de les guies (editor, pàgina web i documents). */
import type { Guide, GuideStyle, ImageMode, Step } from '../shared/types';
import { hostOf } from './describe';
import { regionFor } from './render';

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
    case 'scroll': return 'scroll';
    case 'hover': return 'hover';
    default: return 'text';
  }
}

export const STYLES: GuideStyle[] = ['modern', 'sober', 'kids'];

export const styleOf = (g: Guide): GuideStyle => (g.style && STYLES.includes(g.style) ? g.style : 'modern');

export const isSection = (s: Step) => s.kind === 'section';

/** Número de cada pas: els apartats no compten. */
export function numbering(guide: Guide): Map<string, number> {
  const out = new Map<string, number>();
  let n = 0;
  for (const s of guide.steps) if (!isSection(s)) out.set(s.id, ++n);
  return out;
}

/** Nombre de passos (sense els apartats). */
export const stepCount = (g: Guide) => g.steps.reduce((a, s) => a + (isSection(s) ? 0 : 1), 0);

export interface TocEntry {
  id: string;
  section: boolean;
  /** Número del pas o, en un apartat, el primer i l'últim pas que conté. */
  n?: number;
  range?: [number, number];
  text: string;
}

/**
 * Entrades de l'índex: els apartats (amb els passos que inclouen) si n'hi ha dos o més;
 * si no, els passos, quan n'hi ha prou perquè l'índex sigui útil i no tants que ocupi massa.
 */
export function tocOf(guide: Guide, textOf: (s: Step) => string): TocEntry[] {
  const nums = numbering(guide);
  const sections = guide.steps.filter(isSection);
  if (sections.length >= 2) {
    const out: TocEntry[] = [];
    guide.steps.forEach((s, i) => {
      if (!isSection(s)) return;
      const inside: number[] = [];
      for (let k = i + 1; k < guide.steps.length && !isSection(guide.steps[k]); k++) inside.push(nums.get(guide.steps[k].id)!);
      out.push({ id: s.id, section: true, text: s.text?.trim() || '…', ...(inside.length ? { range: [inside[0], inside[inside.length - 1]] as [number, number] } : {}) });
    });
    return out;
  }
  const count = nums.size;
  if (count < 6 || count > 40) return [];
  return guide.steps.filter((s) => !isSection(s)).map((s) => ({ id: s.id, section: false, n: nums.get(s.id), text: textOf(s) }));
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

const NO_MARK = ['open', 'switch', 'capture', 'note', 'section', 'scroll', 'hover'];

/** On queda el punt del clic dins de la imatge final del pas (en %), per animar-lo a la pàgina web. */
export function markPoint(step: Step, mode: ImageMode): { x: number; y: number } | null {
  if (NO_MARK.includes(step.kind) || step.edits?.noMark) return null;
  const vw = step.vw || 1280;
  const vh = step.vh || 720;
  const manual = step.edits?.mark;
  const box = manual ?? step.box;
  const big = !manual && box && box.w * box.h > vw * vh * 0.3;
  let p: { x: number; y: number };
  if ((!box || big) && step.point) p = step.point;
  else if (box) p = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  else return null;
  const reg = regionFor(step, mode);
  const x = (p.x - reg.x) / reg.w;
  const y = (p.y - reg.y) / reg.h;
  if (x < 0 || x > 1 || y < 0 || y > 1) return null;
  return { x: Math.round(x * 1000) / 10, y: Math.round(y * 1000) / 10 };
}

/** Color fosc del degradat de la capçalera, en CSS. */
export const deepCss = (c: string) => `color-mix(in srgb, ${c} 58%, #1b1034)`;

/** Il·lustració de la capçalera: una escala que puja fins a una bandera, en traç fi i del color de la guia (currentColor). */
export const COVER_ART = `<svg class="cover-art" viewBox="0 0 300 160" aria-hidden="true">
  <path d="M0 160V132h60V104h60V76h60V48h120v112z" fill="currentColor" fill-opacity=".05"/>
  <path d="M8 132h52V104h60V76h60V48h52" fill="none" stroke="currentColor" stroke-opacity=".45" stroke-width="2" stroke-dasharray="1 8" stroke-linecap="round"/>
  <g fill="currentColor"><circle cx="30" cy="120" r="5.5" fill-opacity=".22"/><circle cx="90" cy="92" r="5.5" fill-opacity=".38"/><circle cx="150" cy="64" r="5.5" fill-opacity=".55"/><circle cx="210" cy="36" r="5.5" fill-opacity=".72"/></g>
  <path d="M262 48V8" stroke="currentColor" stroke-opacity=".85" stroke-width="3" stroke-linecap="round"/>
  <path d="M263.5 9.5l25 8.5-25 8.5z" fill="currentColor" fill-opacity=".85"/>
</svg>`;

/** Petjada d'un peu dret (la mateixa de la icona), centrada a (0, 0) i d'uns 32 × 80 unitats. */
export const FOOT =
  '<path d="M-9 -21C-2 -27 12 -26 14.5 -15C16.5 -5 12.5 5 10.5 13C8.5 23 8 36 -1 38C-10 40 -12.5 30 -10.5 22C-8.5 14 -2.5 8 -4.5 0C-6.5 -8 -15 -13 -9 -21Z"/>' +
  '<ellipse cx="-6.5" cy="-33" rx="5.6" ry="7" transform="rotate(-8 -6.5 -33)"/>' +
  '<circle cx="3" cy="-35.5" r="3.9"/><circle cx="9.5" cy="-32" r="3.4"/><circle cx="14" cy="-26.5" r="2.9"/><circle cx="16.8" cy="-20" r="2.5"/>';

/** La mateixa petjada amb tres dits grossos: es llegeix millor quan és petita (icona de 16 px, camí entre passos). */
export const FOOT_BOLD =
  '<path d="M-9 -21C-2 -27 12 -26 14.5 -15C16.5 -5 12.5 5 10.5 13C8.5 23 8 36 -1 38C-10 40 -12.5 30 -10.5 22C-8.5 14 -2.5 8 -4.5 0C-6.5 -8 -15 -13 -9 -21Z"/>' +
  '<ellipse cx="-6" cy="-34" rx="7" ry="8.5" transform="rotate(-8 -6 -34)"/><circle cx="6.5" cy="-34" r="5.2"/><circle cx="15" cy="-25.5" r="4.6"/>';

/** Transformació de la petjada de la icona petita (la de la barra de Chrome) dins d'un quadre de 128 × 128. */
export const FOOT_MARK_T = { x: 58.16, y: 64.7, sc: 1.373, rot: 30, widen: 1.25 };

/** La petjada de Pas a pas com a icona en línia (del color del text), per a la capçalera i la menció final. */
export const footMark = (size: number) =>
  `<svg class="foot-mark" width="${size}" height="${size}" viewBox="0 0 128 128" aria-hidden="true"><g transform="translate(${FOOT_MARK_T.x} ${FOOT_MARK_T.y}) scale(${FOOT_MARK_T.sc}) rotate(${FOOT_MARK_T.rot}) scale(${FOOT_MARK_T.widen} 1)" fill="currentColor">${FOOT_BOLD}</g></svg>`;

/** Adreça curta de la web de Pas a pas, per a la menció dels documents. */
export const HOME_SHORT = 'ja.cat/pas-a-pas';
export const HOME_LINK = 'https://ja.cat/pas-a-pas';

export interface FootPlace {
  x: number;
  y: number;
  rot: number;
  sc: number;
  left: boolean;
  /** Opacitat (0–1). */
  o: number;
}

/** Petjades de la capçalera infantil (viewBox 300 × 160): pugen en diagonal fins a una estrella. */
export const KIDS_FEET: FootPlace[] = (() => {
  const dir = [0.894, -0.447];
  const nrm = [0.447, 0.894];
  return Array.from({ length: 5 }, (_, i) => {
    const left = i % 2 === 0;
    const side = left ? -10 : 10;
    return { x: 44 + dir[0] * i * 44 + nrm[0] * side, y: 142 + dir[1] * i * 44 + nrm[1] * side, rot: 63, sc: 0.42, left, o: 0.3 + i * 0.14 };
  });
})();

export const KIDS_STAR = { x: 262, y: 36, r: 19 };

/** Estrella de cinc puntes centrada a (cx, cy). */
export function starPath(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)} ${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
}

export const footGroup = (f: FootPlace, extra = '') =>
  `<g transform="translate(${f.x.toFixed(1)} ${f.y.toFixed(1)}) rotate(${f.rot}) scale(${f.left ? -f.sc : f.sc} ${f.sc})"${extra}>${FOOT_BOLD}</g>`;

/** Il·lustració de la capçalera infantil: petjades de colors que porten a una estrella, i confeti. */
export const kidsArt = (color: string) => `<svg class="cover-art" viewBox="0 0 300 160" aria-hidden="true">
  ${KIDS_FEET.map((f, i) => footGroup(f, ` fill="${kidsColor(color, i + 1)}" fill-opacity="${(0.35 + f.o * 0.5).toFixed(2)}"`)).join('')}
  <path d="${starPath(KIDS_STAR.x, KIDS_STAR.y, KIDS_STAR.r)}" fill="#f59e0b"/>
  <circle cx="228" cy="16" r="3" fill="#ec4899" fill-opacity=".6"/><circle cx="292" cy="66" r="2.5" fill="#10b981" fill-opacity=".6"/><circle cx="286" cy="14" r="2" fill="#3b82f6" fill-opacity=".6"/><circle cx="222" cy="60" r="2" fill="${color}" fill-opacity=".5"/>
</svg>`;

/** Art de la capçalera segons l'estil (el sobri no en porta). */
export const coverArt = (style: GuideStyle, color: string) => (style === 'kids' ? kidsArt(color) : style === 'sober' ? '' : COVER_ART);

/** Colors alegres dels números a l'estil infantil (el primer és el de la guia). */
export const kidsColor = (brand: string, n: number) => [brand, '#f59e0b', '#10b981', '#3b82f6', '#ec4899'][(n - 1) % 5];

/** Màscara de petjades (dues per tram) per dibuixar el camí entre passos a l'estil infantil. */
export const FEET_MASK = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 56">${footGroup({ x: 18.5, y: 14, rot: 180, sc: 0.21, left: true, o: 1 })}${footGroup({ x: 9.5, y: 42, rot: 180, sc: 0.21, left: false, o: 1 })}</svg>`,
)}")`;
