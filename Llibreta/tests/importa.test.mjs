// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import test from 'node:test';
import { interpretaLlibre, mateixaPersona } from '../js/importa.js';

const full = (nom, titol, files, extra = {}) => ({ nom, celles: { B9: titol, ...Object.fromEntries(files.flatMap(([b, c], i) => [[`B${10 + i}`, b], [`C${10 + i}`, c]])), ...extra } });
let n = 0; const id = () => `a${++n}`;

test('uneix la mateixa persona escrita de maneres diferents', () => {
  const p = (cognoms, nom) => ({ cognoms, nom });
  assert.ok(mateixaPersona(p('Vila Pons', 'Laia'), p('Vilà P.', 'Laia')));
  assert.ok(!mateixaPersona(p('Vila Pons', 'Laia'), p('Vila Mas', 'Laia')));
  assert.ok(!mateixaPersona(p('Vila Pons', 'Laia'), p('Vila Pons', 'Aina')));
});

test('llegeix matèries, grups de Mates i STEAM, i ignora els noms sobrants del costat', () => {
  const r = interpretaLlibre([
    full('4Soc', 'Socials 4t', [['Camps Vila', 'Laia'], ['Font Roca', 'Marc']]),
    full('4Mat', 'Matemàtiques', [['Camps Vila', 'Laia'], ['Font Roca', 'Marc']], { F9: 'Mates A', G9: 'Mates B', F10: 'x', G11: 'x' }),
    full('S1', 'STEAM Beta', [['Camps V., Laia', 'Una Altra']]),
    full('Buit', 'Res', []),
  ], [], id);
  assert.equal(r.alumnes.length, 2); assert.deepEqual(r.materies.map((m) => m.id), ['4soc', '4mat', 'steambeta']);
  assert.equal(r.matricules['4mat'].length, 1); assert.deepEqual(r.matricules.steambeta, [r.alumnes[0].id]); assert.equal(r.unificats.length, 1);
});

test('tornar a importar conserva els identificadors i els articles', () => {
  const previs = [{ id: 'vell', cognoms: 'Camps Vila', nom: 'Laia', curs: '4', article: 'la' }];
  const r = interpretaLlibre([full('4Soc', 'Socials 4t', [['Camps Vila', 'Laia'], ['Nou Pla', 'Pol']])], previs, id);
  assert.equal(r.alumnes[0].id, 'vell'); assert.equal(r.alumnes[0].article, 'la'); assert.equal(r.alumnes.length, 2);
});

test('un Excel que no és el que toca ho diu clarament', () => assert.throws(() => interpretaLlibre([full('x', '', [])]), /cap full/));
