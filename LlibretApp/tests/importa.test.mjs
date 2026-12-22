// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dataDe, esPlantilla, horaDe, interpretaLlibre, interpretaPlantilla, mateixaPersona } from '../js/importa.js';
import { llegeixXlsx } from '../js/xlsx.js';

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

const pestanya = (nom, files) => ({ nom, celles: Object.fromEntries(files.flatMap((v, i) => v.map((x, j) => [`${'ABCDEFG'[j]}${5 + i}`, x]).filter(([, x]) => x))) });
const plantilla = (canvis = {}) => Object.entries({
  Dades: [['Curs', '2027-2028'], ['', '46272'], ['', '30/11/2026'], ['', '2026-12-01'], ['', '9/4/2027'], ['', '12.04.2027'], ['', '22/06/2027']],
  Matèries: [['Soc3', 'Socials 3r', '3A, 3B'], ['Mat4-A', 'Matemàtiques', '4a', 'Mates']],
  Alumnat: [['Vila Pons', 'Laia', '3A', 'La'], ['El Idrissi', 'Omar', '3 b'], ['Serra', 'Pol', '4A', 'el'], ['Roca', 'Ona', '3A', '', 'mat4-a; Soc3']],
  Horari: [['0.3333333333333333', '9:00', 'Soc3', '', 'Mat4-A'], ['9:00', '10h', 'soc3', '', '', '', 'Mat4-A'], ['11:30', '12.30', 'Soc3']], ...canvis,
}).map(([k, v]) => pestanya(k, v));

test('plantilla: grups, matèries triades, horari amb hores seguides i dates de l’Excel', () => {
  const r = interpretaPlantilla(plantilla(), [{ id: 'vell', cognoms: 'Vila Pons', nom: 'Laia', curs: '2', article: '' }], id); const noms = (m) => r.matricules[m].map((x) => r.alumnes.find((a) => a.id === x).nom);
  assert.deepEqual(noms('soc3'), ['Laia', 'Omar', 'Ona']); assert.deepEqual(noms('mat4a'), ['Pol', 'Ona']); assert.deepEqual(r.avisos, []);
  assert.deepEqual(r.alumnes[0], { id: 'vell', cognoms: 'Vila Pons', nom: 'Laia', curs: '3A', article: 'la' }); assert.deepEqual(r.materies.map((m) => m.calendari), ['Socials 3r', 'Mates']);
  assert.deepEqual(r.horari, [{ dia: 1, inici: '08:00', fi: '10:00', materia: 'soc3' }, { dia: 1, inici: '11:30', fi: '12:30', materia: 'soc3' }, { dia: 3, inici: '08:00', fi: '09:00', materia: 'mat4a' }, { dia: 5, inici: '09:00', fi: '10:00', materia: 'mat4a' }]);
  assert.deepEqual(r.config, { curs: '2027-2028', calendari_nom: '', trimestres: [{ n: 1, inici: '2026-09-07', fi: '2026-11-30' }, { n: 2, inici: '2026-12-01', fi: '2027-04-09' }, { n: 3, inici: '2027-04-12', fi: '2027-06-22' }] });
});

test('plantilla: els errors diuen on són i no aturen la resta', () => {
  const r = interpretaPlantilla(plantilla({ Dades: [], Matèries: [['Soc3', 'Socials', '3A'], ['soc3', 'Repetida', '3A'], ['', 'Sense codi'], ['Buida', 'Res', '1Z']], Alumnat: [['Vila', 'Laia', '3A'], ['Mas', '', '3A'], ['Pla', 'Pol', '9X'], ['Riu', 'Ona', '3A', '', 'Física']], Horari: [['vuit', '9:00', 'Soc3'], ['9:00', '10:00', 'Llatí']] }), [], id);
  const tot = r.avisos.join('\n'); for (const x of ['fila 6: el codi «soc3»', 'fila 7: falta el codi', '«Buida» no té cap', 'Alumnat, fila 6: falta el nom', 'Alumnat, fila 7: no queda', 'cap matèria «Física»', 'Horari, fila 5', 'cap matèria «Llatí»', 'dates d’avaluació', 'ni Google Calendar']) assert.ok(tot.includes(x), x);
  assert.equal(r.materies.length, 2); assert.equal(r.alumnes.length, 3); assert.throws(() => interpretaPlantilla(plantilla({ Alumnat: [] })), /«Alumnat»/); assert.throws(() => interpretaPlantilla(plantilla({ Matèries: [] })), /«Matèries»/);
});

test('plantilla: el fitxer que es baixa té la forma que l’app espera i els exemples no s’importen', async () => {
  const b = readFileSync(new URL('../assets/plantilla-llibretapp.xlsx', import.meta.url)); const fulls = await llegeixXlsx(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  assert.ok(esPlantilla(fulls)); assert.deepEqual(fulls.map((f) => f.nom), ['Comença aquí', 'Dades', 'Matèries', 'Alumnat', 'Horari']); assert.throws(() => interpretaPlantilla(fulls), /és buida/); assert.ok(!esPlantilla([{ nom: '4Soc', celles: {} }]));
});

test('hores i dates escrites de maneres diferents', () => {
  for (const [t, be] of [['8:00', '08:00'], ['08.30', '08:30'], ['15h', '15:00'], ['0.5', '12:00'], ['8:00:00', '08:00'], ['25:00', ''], ['', ''], ['matí', '']]) assert.equal(horaDe(t), be, t);
  for (const [t, be] of [['46272', '2026-09-07'], ['7/9/2026', '2026-09-07'], ['2026-9-7', '2026-09-07'], ['31/02/2027', ''], ['setembre', ''], ['', '']]) assert.equal(dataDe(t), be, t);
});
