/* SPDX-License-Identifier: AGPL-3.0-or-later */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mida } from '../js/mida.js';

const pc = (w, alt, densitat = 1, fora = w + 16) => mida({ w, alt, densitat, fora, ratoli: true });

test('un portàtil de 1366 × 768 conserva la disposició al 100, al 125 i al 150 %', () => {
  const reals = [pc(1366, 650), pc(1093, 505, 1.25), pc(911, 415, 1.5)].map((m, i) => { assert.ok(!m.estret); return m.zoom * [1, 1.25, 1.5][i]; });
  /* La mida que es veu de debò és semblant en tots tres casos. */
  for (const r of reals) assert.ok(r >= 0.8 && r <= 0.95, String(r));
});

test('les pantalles grans no queden petites', () => {
  assert.equal(pc(1536, 730, 1.25).zoom, 1);
  assert.ok(pc(1920, 950).zoom >= 1.05);
  assert.ok(pc(1280, 590, 1.5).zoom * 1.5 >= 1.1);
});

test('el zoom de l’usuari s’afegeix al de l’app en comptes de quedar compensat', () => {
  const normal = pc(1366, 650);
  const ampliat = pc(911, 433, 1.5, 1382);
  assert.equal(ampliat.zoom, normal.zoom);
  assert.ok(ampliat.estret);
});

test('tauletes, mòbils i mitges finestres fan servir el disseny adaptable a mida natural', () => {
  assert.deepEqual(mida({ w: 390, alt: 780, fora: 390, densitat: 3, ratoli: false }), { zoom: 1, estret: true, mobil: true });
  assert.deepEqual(mida({ w: 820, alt: 1100, fora: 820, densitat: 2, ratoli: false }), { zoom: 1, estret: true, mobil: false });
  assert.deepEqual(pc(700, 650), { zoom: 1, estret: true, mobil: false });
});
