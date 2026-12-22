// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import test from 'node:test';
import * as d from '../js/domini.js';
import { redacta, bancDeFrases, FRASES } from '../js/comentaris.js';
import { creaDemo } from '../js/demo.js';

const estat = (x = {}) => ({
  config: { trimestres: [{ n: 1, inici: '2026-09-07', fi: '2026-11-30' }, { n: 2, inici: '2026-12-01', fi: '2027-04-11' }, { n: 3, inici: '2027-04-12', fi: '2027-06-30' }] },
  materies: [{ id: '3soc', calendari: 'Socials 3r.ESO' }, { id: 'alfa', calendari: 'STEAM', grup: 'Alfa' }, { id: 'beta', calendari: 'STEAM', grup: 'Beta' }],
  alumnes: [{ id: 'a', nom: 'Aina', cognoms: 'Zurita', article: 'la' }, { id: 'b', nom: 'Pau', cognoms: 'Àvila', article: 'el' }],
  matricules: { '3soc': ['a', 'b'] }, horari: [{ dia: 1, inici: '08:00', fi: '09:00', titol: 'Socials 3r.ESO' }], calendari: null, steam: {}, sessions: {}, orals: {}, ...x,
});
const classe = (data, inici = '08:00') => ({ data, inici, fi: '09:00' });
const amb = (...ss) => estat({ sessions: Object.fromEntries(ss.map((s) => [s.id, s])) });

test('articles i apòstrofs', () => {
  const n = (nom, article) => d.nomAmbArticle({ nom, article });
  const casos = [['Pau', 'el', 'el Pau'], ['Irene', 'la', 'la Irene'], ['Índia', 'la', 'l’Índia'], ['Aya', 'la', 'l’Aya'], ['Hugo', 'el', 'l’Hugo'], ['Helena', 'la', 'l’Helena'], ['Ian', 'el', 'el Ian'], ['Youssef', 'el', 'el Youssef'], ['Yasmin', 'la', 'la Yasmin'], ['Iker', 'el', 'l’Iker'], ['Úrsula', 'la', 'l’Úrsula'], ['Èric', 'el', 'l’Èric'], ['Bob', '', 'Bob']];
  for (const [nom, art, be] of casos) assert.equal(n(nom, art), be);
});

test('ordre alfabètic amb accents', () => assert.deepEqual(d.alumnesDe(estat(), '3soc').map((a) => a.id), ['b', 'a']));

test('classe actual: marge, hores seguides i fora d’hora', () => {
  const cal = { des: '2026-12-01', fins: '2027-01-30', dies: { '2026-12-14': [{ inici: '08:00', fi: '09:00', titol: 'Socials 3r.ESO' }, { inici: '09:00', fi: '10:00', titol: 'STEAM' }] } };
  const e = estat({ calendari: cal, steam: { '2026-12-14': 'Beta' } });
  const a = (h, m) => d.classeActual(e, new Date(2026, 11, 14, h, m));
  assert.equal(a(7, 54), null); assert.equal(a(7, 56).materia.id, '3soc'); assert.equal(a(8, 50).materia.id, '3soc');
  assert.equal(a(8, 56).materia.id, 'beta'); assert.equal(a(9, 59).materia.id, 'beta'); assert.equal(a(10, 0), null);
});

test('un dia festiu cobert pel calendari no agafa l’horari de reserva', () => {
  const cal = { des: '2026-12-01', fins: '2027-01-30', dies: {} };
  assert.equal(d.classesDelDia(estat({ calendari: cal }), '2026-12-28').length, 0);
  assert.equal(d.classesDelDia(estat({ calendari: cal }), '2027-02-01').length, 1);
});

test('STEAM sense grup conegut pregunta quin és', () => {
  const r = d.materiaDeTitol(estat(), 'STEAM', '2026-12-14');
  assert.equal(r.materia, null); assert.deepEqual(r.dubte.map((m) => m.id), ['alfa', 'beta']);
});

test('sessió tancada: qui no té marca compta com a bé; sense tancar, només els criteris marcats', () => {
  let s = d.novaSessio(classe('2026-12-14'), '3soc'); s = d.posaMarca(s, 'a', 'ordinador', 1);
  let r = d.resumAlumne(amb(s), 'b');
  assert.equal(r.criteris.ordinador.sessions, 1); assert.equal(r.criteris.material.sessions, 0);
  r = d.resumAlumne(amb({ ...s, tancada: true }), 'b');
  assert.equal(r.criteris.material.sessions, 1); assert.equal(r.criteris.material.cops, 0);
});

test('absents i qui queda fora de l’abast no compten', () => {
  const s = { ...d.novaSessio(classe('2026-12-14'), '3soc'), tancada: true, absents: ['a'], abast: [] };
  assert.equal(d.resumAlumne(amb(s), 'a').absencies, 1);
  assert.equal(d.resumAlumne(amb(s), 'a').sessions, 0);
  assert.equal(d.resumAlumne(amb(s), 'b').sessions, 0);
});

test('cada observació va a la seva avaluació', () => {
  const s = ['2026-11-30', '2026-12-01', '2027-04-12'].map((x) => ({ ...d.novaSessio(classe(x), '3soc'), tancada: true }));
  for (const t of [1, 2, 3]) assert.equal(d.resumAlumne(amb(...s), 'a', { trimestre: t }).sessions, 1);
  assert.equal(d.trimestreDe(estat(), '2026-07-20'), 1); assert.equal(d.trimestreDe(estat(), '2027-07-20'), 3);
});

test('cicle dels tocs', () => {
  assert.deepEqual([undefined, 1, 3].map((v) => d.seguentValor('treball', v)), [1, 3, 2]);
  assert.equal(d.seguentValor('avisos', 2), 3); assert.equal(d.seguentValor('ordinador', 1), 0);
  const s = d.posaMarca(d.posaMarca(d.novaSessio(classe('2026-12-14'), '3soc'), 'a', 'treball', 1), 'a', 'treball', 2);
  assert.deepEqual(s.obs, {});
});

test('amb poques sessions no hi ha valoració ni esborrany', () => {
  const s = { ...d.novaSessio(classe('2026-12-14'), '3soc'), tancada: true };
  const r = d.resumAlumne(amb(s), 'a');
  assert.equal(r.nivells.treball, null); const x = redacta(estat().alumnes[0], r); assert.ok(x.avis || !x.text);
});

test('els esborranys són frases netes, en totes les versions', () => {
  const e = creaDemo(new Date(2026, 11, 22, 10, 20)); let n = 0;
  for (const a of e.alumnes) for (const versio of [0, 1, 2, 3]) {
    const t = redacta(a, d.resumAlumne(e, a.id, { trimestre: 2 }), { versio }).text; if (!t) continue; n++;
    assert.doesNotMatch(t, /undefined|null|NaN|\s{2}|\.\.|,,| ,| \.|\bde el\b|\ba el\b/, t);
    for (const o of t.split(/(?<=[.!]) /)) assert.match(o, /^[A-ZÀ-Ú]/, t);
    assert.match(t, /[.!]$/); assert.ok(t.length < 430, `${t.length}: ${t}`);
  }
  assert.ok(n > 100);
});

test('el banc de frases personal substitueix el d’origen i, buit, hi torna', () => {
  const k = Object.keys(FRASES)[0]; assert.ok(bancDeFrases({})[k]);
});

test('orals: els continguts fan mitjana entre la nota del grup i la de l’alumne', () => {
  const o = { id: 'o', data: '2026-12-15', materia: '3soc', disseny: 4, continguts: 4, nota: '', alumnes: { a: { ...d.ORAL_BUIT, continguts: 1, didactica: 3 }, b: { preparacio: 2, domini: 2, nota: '' } } };
  const e = estat({ orals: { o } }); const a = d.resumAlumne(e, 'a').oral; const b = d.resumAlumne(e, 'b').oral;
  assert.deepEqual([a.disseny, a.continguts, a.didactica, a.preparacio], [4, 2.5, 3, null]); assert.deepEqual([b.continguts, b.didactica, b.domini], [4, null, 2]);
  assert.deepEqual([1, 2.5, 4].map(d.textNivellOral), ['1', '2,5', '4']);
  assert.equal(d.resumAlumne(e, 'a').notaOral, 3); assert.equal(d.resumAlumne(e, 'a').notaOral, d.notaOral(o, 'a').nota); assert.equal(d.resumAlumne(estat(), 'a').notaOral, 0);
});

test('orals: la nota de cada integrant és la mitjana dels sis ítems', () => {
  const o = { disseny: 4, continguts: 3, alumnes: { a: { preparacio: 3, continguts: 1, domini: 2, didactica: 4, nota: '' }, b: { ...d.ORAL_BUIT, domini: 2 }, c: { nota: '' } } };
  assert.deepEqual(d.notaOral(o, 'a'), { nota: 17 / 6, fets: 6, total: 6 }); assert.deepEqual(d.notaOral(o, 'b'), { nota: 3, fets: 3, total: 6 });
  assert.deepEqual(d.notaOral({ ...o, disseny: 0, continguts: 0 }, 'c'), { nota: 0, fets: 0, total: 6 });
});
