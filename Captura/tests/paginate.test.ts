// SPDX-License-Identifier: AGPL-3.0-or-later
import { busyRuns, linesFromWords, mergeIntervals, paginate } from '../src/core/paginate';

describe('mergeIntervals', () => {
  test('ajunta els intervals que se superposen', () => {
    expect(mergeIntervals([[10, 20], [15, 30], [40, 50]])).toEqual([[10, 30], [40, 50]]);
  });
});

describe('paginate', () => {
  test('sense restriccions, talla cada full sencer', () => {
    expect(paginate({ total: 3000, pageH: 1000, forbidden: [] })).toEqual([1000, 2000]);
  });
  test('una pàgina que hi cap no té salts', () => {
    expect(paginate({ total: 900, pageH: 1000, forbidden: [] })).toEqual([]);
  });
  test('no talla una línia de text: el salt va just abans', () => {
    const b = paginate({ total: 2500, pageH: 1000, forbidden: [[980, 1010]] });
    expect(b[0]).toBeLessThanOrEqual(980);
    expect(b[0]).toBeGreaterThanOrEqual(600);
  });
  test('un bloc més alt que un full es talla igualment', () => {
    const b = paginate({ total: 3000, pageH: 1000, forbidden: [[100, 2900]] });
    expect(b.length).toBeGreaterThanOrEqual(2);
  });
  test('no deixa un títol sol al final del full', () => {
    const b = paginate({ total: 2500, pageH: 1000, forbidden: [], heads: [[900, 940]] });
    expect(b[0]).toBeLessThanOrEqual(900);
  });
  test('cap full no supera l’alçada útil', () => {
    const forbidden: [number, number][] = [];
    for (let y = 0; y < 10000; y += 24) forbidden.push([y + 2, y + 20]);
    const b = paginate({ total: 10000, pageH: 1123, forbidden });
    const edges = [0, ...b, 10000];
    for (let i = 1; i < edges.length; i++) expect(edges[i] - edges[i - 1]).toBeLessThanOrEqual(1123);
    for (const y of b) expect(forbidden.some(([a, z]) => y > a && y < z)).toBe(false);
  });
});

describe('linesFromWords', () => {
  test('agrupa les paraules en línies', () => {
    const lines = linesFromWords([{ y: 10, h: 12 }, { y: 11, h: 12 }, { y: 40, h: 12 }]);
    expect(lines.length).toBe(2);
  });
});

describe('busyRuns', () => {
  test('detecta una franja amb dibuix i deixa lliure el fons llis', () => {
    const w = 100, h = 60;
    const data = new Uint8ClampedArray(w * h * 4).fill(255);
    for (let y = 20; y < 40; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const v = (x * 37 + y * 11) % 2 ? 0 : 255;
      data[i] = data[i + 1] = data[i + 2] = v;
    }
    const runs = busyRuns(data, w, h);
    expect(runs.length).toBe(1);
    expect(runs[0][0]).toBeLessThanOrEqual(20);
    expect(runs[0][1]).toBeGreaterThanOrEqual(39);
  });
});
