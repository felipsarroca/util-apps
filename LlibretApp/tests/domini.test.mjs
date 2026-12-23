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

test('qui s’incorpora més tard no hereta les sessions d’abans', () => {
  const ss = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'].map((x) => ({ ...d.novaSessio(classe(x), '3soc'), tancada: true }));
  const e = { ...amb(...ss), altes: { '3soc': { a: '2026-12-17' } } };
  assert.equal(d.resumAlumne(e, 'a').sessions, 1); assert.equal(d.resumAlumne(e, 'a').nivells.material, null); assert.equal(d.resumAlumne(e, 'b').sessions, 4);
  // Si hi ha una marca d'abans de l'alta, és que hi era.
  ss[0].obs = { a: { material: 1 } }; assert.equal(d.resumAlumne(e, 'a').sessions, 2);
});

test('«Només alguns»: una marca o una nota sempre compten, i la nota d’un absent no es perd', () => {
  const s = { ...d.novaSessio(classe('2026-12-14'), '3soc'), tancada: true, abast: ['b'], obs: { a: { avisos: 2, nota: 'x' } } };
  let r = d.resumAlumne(amb(s), 'a'); assert.equal(r.criteris.avisos.suma, 2); assert.equal(r.notes.length, 1);
  r = d.resumAlumne(amb({ ...s, abast: null, absents: ['a'], obs: { a: { nota: 'metge' } } }), 'a');
  assert.deepEqual([r.sessions, r.absencies, r.notes[0].text, r.historial[0].obs.nota], [0, 1, 'metge', 'metge']);
});

test('noms curts: només les lletres que calen', () => {
  const a = (id, nom, cognoms) => ({ id, nom, cognoms }); const l = [a('1', 'Pau', 'Blanc'), a('2', 'Pau', 'Bosc'), a('3', 'Aya', 'El Idrissi'), a('4', 'aya', 'El Haddad'), a('5', 'Pol', 'Riu'), a('6', 'Pol', 'Riu'), a('7', 'Zoe', '')];
  assert.deepEqual(d.nomsCurts(l), { 1: 'Pau Bl.', 2: 'Pau Bo.', 3: 'Aya El I.', 4: 'aya El H.', 5: 'Pol Riu', 6: 'Pol Riu', 7: 'Zoe' });
  assert.deepEqual(d.nomsCurts([a('1', 'Pau', 'Blanc'), a('2', 'Pol', 'Riu')], { sempre: true }), { 1: 'Pau B.', 2: 'Pol R.' });
});

test('avisa que ara toca una altra classe, però no mentre dura la que és oberta', () => {
  const horari = [['08:00', '09:00', 'Socials 3r.ESO'], ['09:00', '10:00', 'Mates'], ['10:00', '11:00', 'Mates'], ['11:00', '12:00', 'STEAM'], ['12:00', '13:00', 'Reunió']].map(([inici, fi, titol]) => ({ dia: 1, inici, fi, titol }));
  const e = estat({ horari }); e.materies.push({ id: 'mat', calendari: 'Mates' }); const a = (h, m) => new Date(2026, 11, 14, h, m);
  const soc = d.novaSessio(horari[0] && { data: '2026-12-14', ...horari[0] }, '3soc'); const mat = d.novaSessio({ data: '2026-12-14', ...horari[1] }, 'mat');
  assert.equal(d.altraClasseAra(e, a(8, 57), soc), null); assert.equal(d.altraClasseAra(e, a(9, 1), soc).materia.id, 'mat');
  assert.equal(d.altraClasseAra(e, a(10, 5), mat), null); // la mateixa matèria continua
  assert.equal(d.altraClasseAra(e, a(11, 5), mat).dubte.length, 2); assert.equal(d.altraClasseAra(e, a(12, 5), mat), null);
  assert.equal(d.altraClasseAra(e, a(9, 1), { ...mat, data: '2026-12-07' }).inici, '09:00');
});

test('sempre que hi ha un aspecte amb prou dades surt un comentari', () => {
  const buit = { oral: {}, destaca: 0 }; const n = d.IDS_CRITERIS.length;
  for (let i = 1; i < 5 ** n; i++) {
    const nivells = {}; let x = i; for (const c of d.IDS_CRITERIS) { nivells[c] = x % 5 || null; x = Math.floor(x / 5); }
    const { text } = redacta(estat().alumnes[1], { ...buit, nivells });
    if (!/^El Pau \S/.test(text) || /undefined|\s{2}|\.\.| ,| \./.test(text)) assert.fail(`${JSON.stringify(nivells)}: ${text}`);
  }
  assert.equal(redacta(estat().alumnes[1], { ...buit, nivells: { material: 2 } }).text, 'El Pau algunes vegades ve sense el material. Li convé preparar el material abans de venir a classe.');
});

test('orals: qui no ha exposat no rep la nota del grup, tret que encara no s’hagi avaluat ningú', () => {
  const o = { id: 'o', data: '2026-12-15', materia: '3soc', disseny: 4, continguts: 4, nota: '', alumnes: { a: { ...d.ORAL_BUIT, nota: 'Era absent' }, b: { ...d.ORAL_BUIT, domini: 3 } } };
  let r = d.resumAlumne(estat({ orals: { o } }), 'a'); assert.deepEqual([r.notaOral, r.orals.length, r.nivells.oral, r.notes.length, r.historial.length], [0, 0, null, 1, 1]);
  assert.equal(d.resumAlumne(estat({ orals: { o } }), 'b').orals.length, 1);
  r = d.resumAlumne(estat({ orals: { o: { ...o, alumnes: { a: { ...d.ORAL_BUIT }, b: { ...d.ORAL_BUIT } } } } }), 'a'); assert.equal(r.notaOral, 4);
});

test('evolució: només quan el canvi és clar i hi ha prou sessions', () => {
  const l = (...x) => x.flatMap(([v, n]) => Array(n).fill(v));
  assert.equal(d.evolucio(l([-1, 4], [0, 4])), 1); assert.equal(d.evolucio(l([1, 6], [-1, 6])), -1); assert.equal(d.evolucio(l([-1, 5], [0, 1], [0, 5])), 1);
  assert.equal(d.evolucio(l([-1, 3], [1, 4])), 0); // poques sessions
  assert.equal(d.evolucio(l([-1, 2], [0, 10])), 0); assert.equal(d.evolucio([-1, 1, -1, 1, 1, -1, 1, 1, -1, 1]), 0); assert.equal(d.evolucio(l([0, 30])), 0); assert.equal(d.evolucio([]), 0);
});

test('evolució: surt al resum en ordre de data i al comentari, amb un consell si empitjora', () => {
  const dies = Array.from({ length: 10 }, (_, i) => `2026-12-${String(i + 7).padStart(2, '0')}`);
  const fes = (f) => amb(...dies.map((x, i) => ({ ...d.novaSessio(classe(x), '3soc'), tancada: true, obs: f(i) ? { b: { treball: f(i) } } : {} })).reverse());
  let r = d.resumAlumne(fes((i) => (i < 5 ? 1 : 3)), 'b'); assert.equal(r.evolucio.treball, 1); assert.equal(r.evolucio.material, 0); assert.match(redacta(estat().alumnes[1], r).text, /ritme de treball|més constància/);
  r = d.resumAlumne(fes((i) => (i < 5 ? 3 : 0)), 'b'); assert.equal(r.evolucio.treball, -1); const t = redacta(estat().alumnes[1], r).text;
  assert.match(t, /Darrerament treballa amb menys constància/); assert.match(t, /Li convé/); assert.doesNotMatch(t, /Enhorabona|Val la pena/);
});

test('notes del grup: de sessions i d’orals, per matèria i avaluació', () => {
  const s = (data, x) => ({ ...d.novaSessio(classe(data), '3soc'), ...x }); const e = amb(s('2026-12-14', { nota: 'A' }), s('2026-12-15'), s('2026-11-10', { nota: 'B' }), { ...s('2026-12-16', { nota: 'C' }), id: 'x', materia: 'alfa' });
  e.orals = { o: { id: 'o', data: '2026-12-17', materia: '3soc', nota: 'D', alumnes: {} } };
  assert.deepEqual(d.notesGrup(e, { materies: new Set(['3soc']), trimestre: 2 }).map((n) => n.text), ['D', 'A']); assert.equal(d.notesGrup(e).length, 4);
});
