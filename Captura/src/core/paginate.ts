// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Salts de pàgina intel·ligents.
 * La imatge es divideix en fulls de la mateixa alçada, però cada salt es puja fins al punt més proper
 * que no talli cap línia de text, imatge, fila de taula o bloc de codi, i evita deixar un títol sol al final.
 */

export type Interval = [number, number];

export interface PaginateInput {
  /** Alçada total (px CSS). */
  total: number;
  /** Alçada útil d'un full (px CSS). */
  pageH: number;
  /** Intervals que no s'haurien de tallar. */
  forbidden: Interval[];
  /** Títols: si queden a prop del final d'un full, el salt es fa abans del títol. */
  heads?: Interval[];
  /** Fracció mínima del full que s'ha d'omplir abans d'acceptar un salt anticipat (per defecte 0,6). */
  minFill?: number;
}

/** Ordena i fusiona intervals que es toquen. */
export function mergeIntervals(list: Interval[]): Interval[] {
  const sorted = list.filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]);
  const out: Interval[] = [];
  for (const [a, b] of sorted) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** Retorna l'interval (fusionat) que conté estrictament y, si n'hi ha. */
function containing(merged: Interval[], y: number): Interval | null {
  let lo = 0;
  let hi = merged.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const [a, b] = merged[mid];
    if (y <= a) hi = mid - 1;
    else if (y >= b) lo = mid + 1;
    else return merged[mid];
  }
  return null;
}

/** Posicions dels salts (sense el 0 ni el final). */
export function paginate(input: PaginateInput): number[] {
  const { total, pageH } = input;
  if (pageH <= 0 || total <= pageH + 0.5) return [];
  const minFill = input.minFill ?? 0.6;
  // Els blocs més alts que un full no es poden salvar: es tallaran igualment.
  const merged = mergeIntervals(input.forbidden.filter(([a, b]) => b - a < pageH * 0.95));
  const heads = (input.heads ?? []).filter(([a, b]) => b - a < pageH * 0.3).sort((p, q) => p[0] - q[0]);
  const breaks: number[] = [];
  let start = 0;
  let guard = 0;
  while (start + pageH < total - 0.5 && guard++ < 10000) {
    const ideal = start + pageH;
    const lowest = start + pageH * minFill;
    let y = ideal;
    // Puja mentre el salt caigui dins d'un element
    for (let i = 0; i < 1000; i++) {
      const hit = containing(merged, y);
      if (!hit) break;
      y = hit[0];
    }
    if (y < lowest) y = ideal;
    // Un títol a prop del final del full passa al full següent
    const near = pageH * 0.1;
    for (const [ht, hb] of heads) {
      if (hb <= y && y - hb < near && ht > lowest && ht > start) {
        let yy = ht;
        for (let i = 0; i < 1000; i++) {
          const hit = containing(merged, yy);
          if (!hit) break;
          yy = hit[0];
        }
        if (yy > lowest) y = yy;
      }
    }
    y = Math.round(y * 10) / 10;
    if (y <= start + 1) y = ideal;
    breaks.push(y);
    start = y;
  }
  return breaks;
}

/** Fusiona les caixes de les paraules en línies (intervals verticals). */
export function linesFromWords(words: Array<{ y: number; h: number }>): Interval[] {
  return mergeIntervals(words.map((w) => [w.y - 0.5, w.y + w.h + 0.5] as Interval));
}

/**
 * Analitza la imatge per trobar on es pot tallar sense partir res.
 * Una fila és «tranquil·la» si gairebé no té canvis bruscos de color d'esquerra a dreta
 * (com a molt `maxEdges`: les vores d'una columna o d'un full). Les files amb text o fotografies en tenen molts.
 * Retorna els trams ocupats, en files de la imatge d'entrada.
 */
export function busyRuns(data: Uint8ClampedArray, width: number, height: number, tolerance = 40, maxEdges = 4): Interval[] {
  const runs: Interval[] = [];
  let runStart = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    let edges = 0;
    for (let x = 1; x < width; x++) {
      const i = row + x * 4;
      if (Math.abs(data[i] - data[i - 4]) + Math.abs(data[i + 1] - data[i - 3]) + Math.abs(data[i + 2] - data[i - 2]) > tolerance) {
        if (++edges > maxEdges) break;
      }
    }
    const busy = edges > maxEdges;
    if (busy && runStart < 0) runStart = y;
    else if (!busy && runStart >= 0) {
      runs.push([runStart, y]);
      runStart = -1;
    }
  }
  if (runStart >= 0) runs.push([runStart, height]);
  return runs;
}
