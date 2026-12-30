/* SPDX-License-Identifier: AGPL-3.0-or-later */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/domini.js';
import { creaExemple, creaMini, PLANTILLES, TIPUS_PREGUNTA } from '../js/plantilles.js';
import { CASOS } from '../js/guia.js';

const binom = (n, p, k) => { let c = 1; for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1); return c * p ** k * (1 - p) ** (n - k); };

/* Classe petita feta a mà per comprovar els comptes un per un. */
function classe(noms, preguntes, respostes) {
  const alumnes = noms.map(n => ({ id: n, nom: n }));
  const soc = D.nouSociograma({ alumnes, preguntes });
  for (const [qui, tries] of Object.entries(respostes)) soc.respostes[qui] = { quan: '', via: 'paper', tries };
  return soc;
}
const Q = (id, ambit, signe, max = 3) => ({ id, text: id, ambit, signe, max });

test('la distribució de Poisson-binomial coincideix amb la binomial', () => {
  const d = D.poissonBinomial(new Array(24).fill(3 / 24));
  for (let k = 0; k <= 24; k++) assert.ok(Math.abs(d[k] - binom(24, 0.125, k)) < 1e-12);
  assert.ok(Math.abs(d.reduce((a, b) => a + b, 0) - 1) < 1e-12);
});

test('amb tres eleccions, el llindar alt és 7 com a Newcomb i Bukowski (1983)', () => {
  for (const n of [20, 25, 30, 35]) {
    const d = D.poissonBinomial(new Array(n - 1).fill(3 / (n - 1)));
    assert.ok(D.cuaAlta(d, 7) <= 0.05, `n=${n}`);
    assert.ok(D.cuaAlta(d, 6) > 0.05, `n=${n}`);
  }
});

test('amb tres eleccions i tres rebuigs, l’impacte baix és de dos o menys', () => {
  for (const n of [20, 25, 30, 35]) {
    const d = D.poissonBinomial(new Array(n - 1).fill(6 / (n - 1)));
    assert.ok(D.cuaBaixa(d, 1) <= 0.05, `n=${n}`);
    assert.ok(D.cuaBaixa(d, 3) > 0.05, `n=${n}`);
  }
});

test('compta eleccions, reciprocitats i rebuigs', () => {
  const soc = classe(['A', 'B', 'C', 'D'], [Q('t', 'academic', 1), Q('a', 'amistat', 1), Q('r', 'academic', -1)], {
    A: { t: ['B', 'C'], a: ['B'], r: ['D'] },
    B: { t: ['A'], a: [], r: [] },
    C: { t: ['A'], a: ['D'], r: ['D'] },
    D: { t: [], a: ['A'], r: ['A'] }
  });
  const r = D.calcula(soc);
  const p = Object.fromEntries(r.persones.map(x => [x.nom, x]));
  const noms = (l) => l.map(i => r.persones[i].nom).sort();
  assert.deepEqual([p.A.rebudes, p.B.rebudes, p.C.rebudes, p.D.rebudes], [3, 1, 1, 1]);
  assert.equal(p.B.mencions, 2, 'B té dues mencions de la mateixa persona');
  assert.deepEqual([p.A.rebuigs, p.D.rebuigs], [1, 2]);
  assert.deepEqual(noms(p.A.mutues), ['B', 'C']);
  assert.deepEqual(noms(p.A.mutuesNeg), ['D']);
  assert.deepEqual(noms(p.D.opostes), ['A']);
  assert.equal(r.correspostes.parelles, 2);
  assert.equal(r.correspostes.pct, Math.round((100 * 4) / 6));
  const ac = D.calcula(soc, 'academic');
  assert.equal(ac.persones.find(x => x.nom === 'D').rebudes, 0);
  const am = D.calcula(soc, 'amistat');
  assert.equal(am.hiHaNeg, false);
  assert.equal(am.persones.find(x => x.nom === 'B').rebudes, 1);
});

test('mutu vol dir en el mateix àmbit; el rebuig mutu, per al que sigui', () => {
  const soc = classe(['A', 'B', 'C'], [Q('t', 'academic', 1), Q('a', 'amistat', 1), Q('rt', 'academic', -1), Q('ra', 'amistat', -1)], {
    A: { t: ['B'], a: [], rt: ['C'], ra: [] },
    B: { t: [], a: ['A'], rt: [], ra: [] },
    C: { t: [], a: [], rt: [], ra: ['A'] }
  });
  const r = D.calcula(soc);
  const p = Object.fromEntries(r.persones.map(x => [x.nom, x]));
  assert.deepEqual(p.A.mutues, [], 'l’un tria per treballar i l’altre per amistat: no és mutu');
  assert.equal(r.correspostes.pct, 0);
  assert.equal(p.A.mutuesNeg.length, 1);
  const sols = D.lectura(soc, r, D.detectaGrups(r)).find(x => x.clau === 'sols');
  assert.deepEqual([...sols.qui].sort(), [p.A.i, p.B.i].sort(), 'la lectura compta igual que els dibuixos');
  assert.match(sols.text, /per al mateix/);
  assert.equal(D.companyia(r, p.A.i).bones[0].mutu, false);
});

test('qui no té cap elecció, ni feta ni rebuda, no és de cap grup', () => {
  const soc = classe(['A', 'B', 'C', 'D', 'Sol', 'Sola'], [Q('t', 'academic', 1)], {
    A: { t: ['B'] }, B: { t: ['A'] }, C: { t: ['D'] }, D: { t: ['C'] }, Sol: { t: [] }, Sola: { t: [] }
  });
  const r = D.calcula(soc);
  const g = D.detectaGrups(r);
  assert.equal(g.grups.length, 2);
  for (const nom of ['Sol', 'Sola']) assert.equal(g.de[r.persones.find(p => p.nom === nom).i], -1);
});

test('qui només tria gent d’un grup, sense que ningú l’hi hagi triat, queda fora del grup', () => {
  const soc = classe(['A', 'B', 'C', 'D', 'E', 'Truca', 'Segueix'], [Q('t', 'academic', 1)], {
    A: { t: ['B', 'C'] }, B: { t: ['A', 'C'] }, C: { t: ['A', 'B'] }, D: { t: ['E'] }, E: { t: ['D'] },
    Truca: { t: ['A', 'B'] }, Segueix: { t: ['Truca'] }
  });
  const r = D.calcula(soc);
  const g = D.detectaGrups(r);
  const de = (nom) => g.de[r.persones.find(p => p.nom === nom).i];
  assert.equal(g.grups.length, 2);
  assert.ok(de('A') >= 0 && de('A') === de('B') && de('B') === de('C'));
  for (const nom of ['Truca', 'Segueix']) assert.equal(de(nom), -1, nom);
});

test('els números no segueixen l’ordre alfabètic i les llistes es poden ordenar', () => {
  const r = D.calcula(creaExemple());
  const noms = r.persones.map(p => p.nom);
  const alfabetic = D.ordenaPerNom(r.persones).map(p => p.nom);
  assert.notDeepEqual(noms, alfabetic);
  const tots = r.persones.map(p => p.i);
  assert.deepEqual(D.perVeure(r, tots).map(i => noms[i]), alfabetic);
  assert.deepEqual(D.perVeure(r, [...tots].reverse(), false), tots);
});

test('la participació del 70 % es mira amb el valor exacte', () => {
  const noms = Array.from({ length: 23 }, (_, i) => `P${i}`);
  const amb = (k) => D.fiabilitat(D.calcula(classe(noms, [Q('t', 'academic', 1)], Object.fromEntries(noms.slice(0, k).map((x, i) => [x, { t: [noms[(i + 1) % 23]] }])))));
  assert.equal(amb(16)[0].nivell, 'alt', '16 de 23 són el 69,6 %, encara que s’arrodoneixi a 70');
  assert.equal(amb(17)[0].nivell, 'baix');
});

test('la diferència entre àmbits s’ha de veure en els números tal com són', () => {
  const persona = (x) => ({ rebudes: x });
  const fals = (l) => ({ hiHaPos: true, persones: l.map(persona), pos: { mitjana: l.reduce((a, b) => a + b, 0) / l.length } });
  /* Dues preguntes de treball i una d’amistat: 4 i 4 no és cap diferència encara que la mitjana sigui el doble. */
  assert.deepEqual(D.diferencies(fals([4, 8, 8, 8, 8]), fals([4, 4, 4, 4, 0])).filter(d => d.i === 0), []);
  /* Es demana el mateix en tots dos sentits. Si d'un àmbit n'hi ha el doble d'eleccions, 7 i 2 no és prou clar; 9 i 1, sí. */
  const tots = (a, b) => [D.diferencies(fals(a), fals(b)), D.diferencies(fals(b), fals(a))].map(l => l.map(d => [d.i, d.dif]));
  assert.deepEqual(tots([7, 1, 0, 0], [2, 1, 1, 0]), [[], []]);
  assert.deepEqual(tots([9, 1, 1, 1], [1, 2, 2, 1]), [[[0, 3.5]], [[0, -3.5]]]);
  /* Tres de diferència justos, encara que en fer la proporció surti 2,9999999999999996. */
  assert.deepEqual(D.diferencies(fals([4, 0, 0, 0, 0]), fals([0, 1, 1, 1, 0])).map(d => d.i), [0]);
});

test('un àmbit sense cap pregunta en positiu no diu que ningú no ha triat algú', () => {
  const soc = classe(['A', 'B', 'C', 'D'], [Q('t', 'academic', 1), Q('r', 'amistat', -1)], { A: { t: ['B'], r: ['C'] }, B: { t: ['A'], r: [] } });
  assert.ok(D.calcula(soc, 'amistat').persones.every(p => p.tipus !== 'ningu'));
});

/* Classe de n persones on cadascú tria qui diu la funció. */
function classeDe(n, preguntes, tria) {
  const noms = Array.from({ length: n }, (_, i) => `P${i}`);
  return classe(noms, preguntes, Object.fromEntries(noms.map((x, i) => [x, Object.fromEntries(preguntes.map(q => [q.id, tria(q.id, i, n).map(j => `P${j}`)]))])));
}
const tipusDe = (soc) => Object.fromEntries(D.calcula(soc).persones.map(p => [p.nom, p.tipus]));

test('una sola elecció i pocs rebuigs: s’avisa; amb rebuigs o si gairebé ningú no en rep més, no', () => {
  /* Tothom tria els tres següents, llevat de P0, que només el tria P19. */
  const cercle = (i, n) => [1, 2, 3].map(k => (i + k) % n).filter(j => j !== 0 || i === n - 1);
  const pos = [Q('t', 'academic', 1)];
  const soc = classeDe(20, pos, (q, i, n) => cercle(i, n));
  const r = D.calcula(soc);
  const p0 = r.persones.find(p => p.nom === 'P0');
  assert.equal(p0.rebudes, 1);
  assert.ok(r.pos.mitjana > 2);
  assert.equal(p0.tipus, 'una');
  assert.equal(r.persones.filter(p => p.tipus === 'una').length, 1);
  const punt = D.lectura(soc, r, D.detectaGrups(r)).find(x => x.clau === 'una');
  assert.equal(punt.titol, 'Rep una sola elecció');
  assert.deepEqual(punt.qui.map(i => r.persones[i].nom), ['P0']);
  assert.equal(punt.text, 'Només l’ha triat una persona.', 'sense preguntes negatives, dels rebuigs no se’n sap res');
  /* Amb preguntes negatives: menys rebuigs que la mitjana, sí; tants o més, no. */
  const amb = (quants) => classeDe(20, [...pos, Q('r', 'academic', -1)], (q, i, n) => (q === 't' ? cercle(i, n) : i >= 5 && i < 5 + quants ? [0] : [(i + 7) % n].filter(j => j !== 0)));
  assert.equal(tipusDe(amb(0)).P0, 'una');
  assert.notEqual(tipusDe(amb(2)).P0, 'una');
  assert.match(D.lectura(amb(0), D.calcula(amb(0)), D.detectaGrups(D.calcula(amb(0)))).find(x => x.clau === 'una').text, /rep menys rebuigs que la mitjana/);
  /* Si cadascú només en tria una o dues, rebre'n una és el més normal. */
  assert.ok(!Object.values(tipusDe(classeDe(20, pos, (q, i, n) => [(i + 1) % n]))).includes('una'));
  assert.ok(!Object.values(tipusDe(classeDe(20, pos, (q, i, n) => [(i + 1) % n, (i + 2) % n].filter(j => j !== 0 || i === n - 1)))).includes('una'));
});

test('una o dues persones mai no fan que algú surti amb «molts» rebuigs o «moltes» eleccions', () => {
  const preguntes = [Q('t', 'academic', 1), Q('r', 'academic', -1), Q('f', 'fora', 1)];
  const amb = (quants) => classeDe(24, preguntes, (q, i, n) => (q === 't' ? [(i + 1) % n, (i + 2) % n, (i + 3) % n] : i > 0 && i <= quants ? [0] : []));
  for (const quants of [1, 2]) {
    const soc = amb(quants);
    const r = D.calcula(soc);
    const p0 = r.persones.find(p => p.nom === 'P0');
    assert.equal(p0.rebuigs, quants);
    assert.ok(D.cuaAlta(r.neg.dist[p0.i], quants) <= D.ALFA, 'per atzar ja seria estrany, però no n’hi ha prou');
    assert.equal(p0.tipus, 'mitja');
    assert.ok(!D.lectura(soc, r, D.detectaGrups(r)).some(x => ['rebuig', 'controvertit'].includes(x.clau)));
    assert.deepEqual(D.esments(soc, r)[0].qui, []);
  }
  assert.equal(tipusDe(amb(3)).P0, 'rebutjat');
  assert.equal(D.esments(amb(3), D.calcula(amb(3)))[0].qui.length, 1);
});

test('avisa de qui tria algú que li fa un rebuig, i diu qui és qui', () => {
  const soc = classe(['A', 'B', 'C', 'D'], [Q('t', 'academic', 1), Q('r', 'amistat', -1)], {
    A: { t: ['B'], r: [] }, B: { t: ['C'], r: ['A'] }, C: { t: ['B'], r: ['D'] }, D: { t: ['A'], r: ['C'] }
  });
  const r = D.calcula(soc);
  const punts = D.lectura(soc, r, D.detectaGrups(r));
  const noms = (clau) => punts.find(p => p.clau === clau)?.parelles.map(x => x.map(i => r.persones[i].nom).join('')).sort();
  assert.deepEqual(noms('oposades'), ['AB'], 'A tria B, i B posa A en una pregunta negativa');
  assert.match(punts.find(p => p.clau === 'oposades').text, /la segona l’ha posada en una pregunta negativa/, 'no se suposa que l’eviti');
  assert.equal(punts.find(p => p.clau === 'oposades').sentit, true);
  assert.deepEqual(noms('rebuig-mutu').map(x => [...x].sort().join('')), ['CD']);
  assert.equal(punts.find(p => p.clau === 'rebuig-mutu').sentit, undefined);
});

test('la lectura no proposa mai ajuntar dues persones amb un rebuig sense avisar-ne', () => {
  /* A tria B, B tria C i C tria A. A més, B rebutja A: l'única persona que A ha triat. */
  const soc = classe(['A', 'B', 'C'], [Q('t', 'academic', 1), Q('r', 'amistat', -1)], { A: { t: ['B'], r: [] }, B: { t: ['C'], r: ['A'] }, C: { t: ['A'], r: [] } });
  const accio = (s, r, amb) => D.lectura(s, r, D.detectaGrups(r), amb).find(p => p.clau === 'sols').accio;
  const [tot, treball] = [D.calcula(soc), D.calcula(soc, 'academic')];
  assert.match(accio(soc, tot), /Evita, però, les persones amb qui hi hagi algun rebuig\.$/);
  /* També si el rebuig és d'un altre àmbit i no es veu. */
  assert.doesNotMatch(accio(soc, treball), /Evita/);
  assert.match(accio(soc, treball, { ...treball, neg: tot.neg, hiHaNeg: true }), /Evita/);
  soc.respostes.B.tries.r = [];
  assert.doesNotMatch(accio(soc, D.calcula(soc)), /Evita/, 'sense cap rebuig entre qui s’ha triat, no cal dir-ho');
});

test('si hi ha alguna elecció mútua, no es diu mai que no n’hi hagi cap', () => {
  /* 45 persones i 450 eleccions: només una parella es tria mútuament, i això és el 0,4 %. */
  const n = 45;
  const soc = classeDe(n, [Q('t', 'academic', 1, 10)], (q, i) => Array.from({ length: 10 }, (_, k) => (i + k + 1) % n));
  assert.equal(D.calcula(soc).correspostes.pct, 0);
  soc.respostes.P1.tries.t = ['P0', ...soc.respostes.P1.tries.t.slice(1)];
  const r = D.calcula(soc);
  assert.deepEqual([r.correspostes.parelles, r.eleccions, r.correspostes.pct], [1, 450, 1]);
  assert.doesNotMatch(D.mutuesEnParaules(r.correspostes.pct), /[Cc]ap/);
});

test('l’avís de casualitat diu què pot ser casual', () => {
  const rebudes = { ningu: 0, rebutjat: 0, una: 1 };
  const persona = ([t, pocSegur]) => ({ tipus: t, rebudes: rebudes[t] ?? 4, emeses: 3, pocSegur });
  const amb = (tipus) => ({ participacio: { fets: 20, total: 20 }, n: 20, hiHaPos: true, persones: [...tipus, ...new Array(20 - tipus.length).fill(['mitja', true])].map(persona) });
  const text = (...tipus) => D.fiabilitat(amb(tipus)).map(a => a.text).join(' ');
  assert.equal(text(['ningu', true], ['una', true], ['mitja', false]), '');
  assert.match(text(['ningu', false]), /quedar-se sense cap elecció pot ser casualitat/);
  assert.match(text(['una', false], ['ningu', true]), /persona, rebre’n una de sola pot ser casualitat/);
  assert.match(text(['una', false], ['ningu', false]), /quedar-se sense cap elecció o rebre’n una de sola pot ser casualitat/);
  /* Qui no rep cap elecció i sí molts rebuigs també surt a «Ningú no l’ha triat»: l’avís també hi ha de ser. */
  assert.match(text(['rebutjat', false]), /quedar-se sense cap elecció pot ser casualitat/);
});

test('amb menys de mitja classe no es treu cap conclusió, encara que els qüestionaris s’hagin lliurat', () => {
  const amb = (quants, tries = (r) => r.tries) => {
    const soc = creaExemple();
    soc.respostes = Object.fromEntries(Object.entries(soc.respostes).slice(0, quants).map(([id, r]) => [id, { ...r, tries: tries(r) }]));
    const r = D.calcula(soc);
    return { punts: D.lectura(soc, r, D.detectaGrups(r)), avisos: D.fiabilitat(r), llegible: D.esPotLlegir(r), grups: D.detectaGrups(r) };
  };
  for (const quants of [1, 5, 12]) {
    const x = amb(quants);
    assert.equal(x.llegible, false);
    assert.deepEqual(x.punts, [], `${quants} de 26`);
    assert.deepEqual([x.grups.grups, new Set(x.grups.de)], [[], new Set([-1])], 'ni es dibuixa cap grup');
    assert.equal(x.avisos.length, 1);
    assert.match(x.avisos[0].text, /Amb menys de mitja classe no es pot treure cap conclusió/);
  }
  assert.match(amb(1).avisos[0].text, /^Només hi ha 1 resposta de 26\./);
  assert.ok(amb(13).punts.length > 0, 'amb mitja classe ja es llegeix, amb un avís');
  assert.match(amb(13).avisos[0].text, /Amb menys del 70\s%/);
  /* Tothom ho lliura, però en blanc: no vol dir que ningú no hagi triat ningú. */
  const blanc = amb(25, (r) => Object.fromEntries(Object.keys(r.tries).map(q => [q, []])));
  assert.deepEqual(blanc.punts, []);
  assert.deepEqual(blanc.avisos.map(a => [a.nivell, a.text]), [['alt', 'Menys de mitja classe ha triat algú: no es pot treure cap conclusió.']]);
});

test('si gairebé ningú no ha contestat les preguntes d’amistat, no se’n compara cap amb les de treball', () => {
  const soc = creaExemple();
  const amistat = soc.preguntes.filter(q => q.ambit === 'amistat').map(q => q.id);
  const claus = (s) => { const r = D.calcula(s); return D.lectura(s, r, D.detectaGrups(r)).map(p => p.clau); };
  assert.ok(claus(soc).includes('mes-treball'));
  Object.values(soc.respostes).slice(3).forEach(r => amistat.forEach(q => { r.tries[q] = []; }));
  assert.ok(D.esPotLlegir(D.calcula(soc)));
  assert.ok(!claus(soc).some(c => c.startsWith('mes-')), 'la diferència seria només del blanc');
});

test('un àmbit que només té preguntes negatives es llegeix segons qui ha respost', () => {
  const noms = Array.from({ length: 12 }, (_, i) => `P${i}`);
  const soc = classe(noms, [Q('t', 'academic', 1), Q('r', 'amistat', -1)], Object.fromEntries(noms.map((x, i) => [x, { t: [noms[(i + 1) % 12]], r: i > 0 && i < 5 ? ['P0'] : [] }])));
  const r = D.calcula(soc, 'amistat');
  assert.equal(D.esPotLlegir(r), true);
  assert.deepEqual(D.lectura(soc, r, D.detectaGrups(r)).map(p => p.clau), ['rebuig']);
});

test('la lectura s’ordena en tres blocs i no se’n perd cap punt', () => {
  const soc = creaExemple();
  const r = D.calcula(soc);
  const punts = D.lectura(soc, r, D.detectaGrups(r));
  const blocs = D.perBlocs(punts);
  assert.deepEqual(blocs.map(b => b.titol), ['A qui convé prestar atenció?', 'Quines relacions hi ha a la classe?', 'Quins punts forts té el grup?']);
  assert.deepEqual(blocs.map(b => b.punts.length > 0), [true, true, true]);
  assert.deepEqual(blocs.flatMap(b => b.punts).map(p => p.clau).sort(), punts.map(p => p.clau).sort());
  assert.deepEqual(D.perBlocs([]).map(b => b.punts), [[], [], []]);
});

test('els consells de cada fitxa surten de les dades i diuen noms que hi poden anar bé', () => {
  const soc = creaExemple();
  const R = { tot: D.calcula(soc), academic: D.calcula(soc, 'academic'), amistat: D.calcula(soc, 'amistat') };
  const r = R.tot;
  const aPart = D.esments(soc, r);
  const de = (nom) => { const i = r.persones.find(p => p.nom === nom).i; return D.consells(R, r, aPart, i, D.companyia(r, i)).map(c => ({ ...c, noms: c.noms.map(j => r.persones[j].nom) })); };
  const vera = de('Vera');
  assert.deepEqual(vera.map(c => c.text), ['Per seure o fer equip, {noms}: són persones que ha triat.', 'A «Qui ajuda els altres quan ho necessiten?» hi surt 7 vegades: dona-li un paper on això es vegi.']);
  assert.deepEqual([...vera[0].noms].sort(), ['Aina', 'Dídac', 'Laia']);
  const hugo = de('Hugo');
  assert.equal(hugo[0].text, 'Parla-hi abans de treure conclusions: el sociograma no diu el perquè.');
  assert.equal(hugo.at(-1).text, 'Millor que no faci equip amb {noms}: hi ha algun rebuig.');
  assert.match(hugo.at(-1).mes, /^\d+ persones més$/);
  assert.equal(vera[0].mes, null);
  assert.equal(de('Ismael')[0].text, 'Encara no ha respost: quan ho faci, se sabrà a qui triaria.');
  /* Ningú no es proposa com a companyia de qui li ha fet un rebuig, ni a l'inrevés, i cap frase no demana més noms dels que dona. */
  for (const p of r.persones) {
    for (const c of D.consells(R, r, aPart, p.i, D.companyia(r, p.i))) {
      assert.equal(c.text.includes('{noms}'), c.noms.length > 0, c.text);
      assert.ok(c.noms.length <= 3);
      if (!c.text.startsWith('Millor que')) assert.ok(c.noms.every(j => !r.neg.m[p.i][j] && !r.neg.m[j][p.i]), `${p.nom}: ${c.text}`);
      assert.doesNotMatch(c.text, /undefined|null|NaN|\{(?!noms\})/);
    }
  }
  /* Amb menys de mitja classe, cap consell. */
  soc.respostes = Object.fromEntries(Object.entries(soc.respostes).slice(0, 12));
  const poc = { tot: D.calcula(soc), academic: D.calcula(soc, 'academic'), amistat: D.calcula(soc, 'amistat') };
  assert.ok(poc.tot.persones.every(p => !D.consells(poc, poc.tot, D.esments(soc, poc.tot), p.i, D.companyia(poc.tot, p.i)).length));
});

test('l’empremta canvia amb les preguntes, no amb l’ordre, l’àmbit o el sentit', () => {
  const soc = creaExemple();
  const e = D.empremta(soc);
  const amb = (f) => { const c = JSON.parse(JSON.stringify(soc)); f(c.preguntes); return D.empremta(c); };
  assert.equal(amb(q => q.reverse()), e);
  assert.equal(amb(q => { q[0].ambit = 'amistat'; q[0].signe = -1; }), e);
  assert.equal(amb(q => { q[0].text = 'Who would you like to work with?'; }), e, 'en una altra llengua, una pregunta de l’app és la mateixa');
  assert.notEqual(amb(q => { q[0].text = 'Una altra pregunta?'; q[0].ca = null; }), e);
  assert.notEqual(amb(q => { q[0].max = 1; }), e);
  assert.notEqual(amb(q => q.pop()), e);
});

test('els noms llargs s’abreugen sense que dos quedin iguals', () => {
  const noms = ['Aina', 'Maria del Carme Fernández Rodríguez', 'Maria del Carme Fernández Rodrigo', 'Joan Sebastià Puigdevall Casadevall', 'Joan Sebastià Puigdevall Casadevant'];
  const curts = D.abreuja(noms);
  assert.equal(curts[0], 'Aina');
  assert.equal(new Set(curts).size, noms.length, curts.join(' | '));
  assert.ok(curts.every(c => c.length <= 22), curts.join(' | '));
  assert.deepEqual(D.abreuja(['1', '2']), ['1', '2']);
});

test('els números del full de paper no canvien quan s’afegeix o es treu algú', () => {
  const soc = classe(['Biel', 'Aina', 'Carla'], [Q('t', 'academic', 1)], {});
  soc.numeros = D.numeracio(soc);
  assert.deepEqual(soc.numeros, ['Aina', 'Biel', 'Carla']);
  soc.alumnes.push({ id: 'Abril', nom: 'Abril' });
  D.treuAlumne(soc, 'Biel');
  assert.deepEqual(D.numeracio(soc), ['Aina', 'Biel', 'Carla', 'Abril']);
  assert.deepEqual(D.tornaAPassar(soc, 'x').numeros, soc.numeros);
});

test('les respostes es validen: ni un mateix, ni repetits, ni desconeguts, ni més del compte', () => {
  const soc = classe(['A', 'B', 'C', 'D'], [Q('t', 'academic', 1, 2), Q('l', 'amistat', 1, D.SENSE_LIMIT)], {});
  assert.deepEqual(D.netejaRespostes(soc, 'A', { t: ['A', 'B', 'B', 'X', 'C', 'D'], l: ['B', 'C', 'D'], z: ['B'] }), { t: ['B', 'C'], l: ['B', 'C', 'D'] });
  assert.equal(D.netejaRespostes(soc, 'X', {}), null);
  assert.deepEqual(D.netejaRespostes(soc, 'A', null), { t: [], l: [] });
  assert.deepEqual(D.netejaRespostes(soc, 'A', { t: [{}, 3, null] }), { t: [], l: [] });
});

test('treure una persona o una pregunta no deixa restes', () => {
  const soc = classe(['A', 'B', 'C'], [Q('t', 'academic', 1), Q('a', 'amistat', 1)], { A: { t: ['B', 'C'], a: ['B'] }, B: { t: ['A'], a: [] } });
  D.treuAlumne(soc, 'B');
  assert.deepEqual(Object.keys(soc.respostes), ['A']);
  assert.deepEqual(soc.respostes.A.tries, { t: ['C'], a: [] });
  D.treuPregunta(soc, 'a');
  assert.deepEqual(soc.respostes.A.tries, { t: ['C'] });
});

test('la classe d’exemple mostra tots els casos', () => {
  const soc = creaExemple();
  const r = D.calcula(soc);
  const t = (nom) => r.persones.find(p => p.nom === nom);
  assert.equal(r.n, 26);
  assert.equal(r.participacio.fets, 25);
  assert.equal(t('Hugo').tipus, 'rebutjat');
  assert.equal(t('Adam').tipus, 'controvertit');
  assert.equal(t('Sergi').tipus, 'ningu');
  assert.equal(t('Vera').tipus, 'ningu');
  assert.equal(t('Inés').tipus, 'una');
  assert.equal(t('Ismael').respost, false);
  const g = D.detectaGrups(r);
  assert.ok(g.grups.length >= 4 && g.grups.length <= 6, `grups: ${g.grups.length}`);
  const de = (nom) => g.de[t(nom).i];
  assert.equal(de('Abril'), de('Carla'));
  assert.equal(de('Fatou'), de('Salma'));
  assert.notEqual(de('Abril'), de('Omar'));
  assert.ok(g.grups[de('Abril')].tancat || g.grups.some(x => x.tancat));
  const punts = D.lectura(soc, r, g);
  const claus = punts.map(p => p.clau);
  for (const c of ['ningu', 'una', 'rebuig', 'controvertit', 'preferit', 'pont', 'tancat', 'mes-treball', 'mes-amistat', 'oposades', 'rebuig-mutu']) assert.ok(claus.includes(c), `falta ${c}: ${claus}`);
});

test('els grups són estables: el mateix resultat cada vegada', () => {
  const soc = creaExemple();
  const a = D.detectaGrups(D.calcula(soc));
  const b = D.detectaGrups(D.calcula(soc));
  assert.deepEqual(a.de, b.de);
});

test('sense preguntes en negatiu no hi ha rebutjats ni controvertits', () => {
  const soc = creaExemple();
  soc.preguntes.filter(q => q.signe === -1).forEach(q => D.treuPregunta(soc, q.id));
  const tipus = new Set(D.calcula(soc).persones.map(p => p.tipus));
  assert.ok(!tipus.has('rebutjat') && !tipus.has('controvertit'));
  assert.ok(tipus.has('preferit'));
});

test('casos límit: classe buida, sense respostes i de dues persones', () => {
  const buida = D.nouSociograma();
  assert.equal(D.calcula(buida).n, 0);
  assert.deepEqual(D.detectaGrups(D.calcula(buida)).grups, []);
  const sense = classe(['A', 'B', 'C'], [Q('t', 'academic', 1)], {});
  const r = D.calcula(sense);
  assert.equal(r.participacio.pct, 0);
  assert.equal(D.fiabilitat(r)[0].nivell, 'alt');
  assert.deepEqual(D.lectura(sense, r, D.detectaGrups(r)), []);
  const dos = classe(['A', 'B'], [Q('t', 'academic', 1)], { A: { t: ['B'] }, B: { t: ['A'] } });
  assert.equal(D.calcula(dos).correspostes.pct, 100);
  const blanc = classe(['A', 'B', 'C'], [Q('t', 'academic', 1)], { A: { t: [] }, B: { t: [] }, C: { t: [] } });
  assert.equal(D.calcula(blanc).persones[0].tipus, 'ningu');
});

test('neteja llistes enganxades', () => {
  assert.deepEqual(D.netejaLlista('1. Marta Puig\n 2) Pau Riu\n\n3\tJan   Mas\n- Laia\n• Noa\n12\n'), ['Marta Puig', 'Pau Riu', 'Jan Mas', 'Laia', 'Noa']);
  /* Un PDF pot portar l'accent separat de la lletra o caràcters que no es veuen. */
  assert.deepEqual(D.netejaLlista('A\u0300lex\nNo\u200ba\u00ad'), ['Àlex', 'Noa']);
  assert.equal(D.nomsRepetits([{ id: 'a', nom: 'Àlex' }, { id: 'b', nom: 'A\u0300lex' }, { id: 'c', nom: 'Alex' }]).length, 2);
  assert.ok(D.semblaAmbCognoms(['Puig Vila, Marta', 'Riu Sants, Pau']));
  assert.ok(!D.semblaAmbCognoms(['Marta', 'Pau']));
});

test('escurça noms sense repetir-ne cap', () => {
  assert.deepEqual(D.escurcaNoms(['PUIG VILA, MARTA', 'de la Fuente Gil, Marc', 'Pons Serra, Marc', 'Prat Mas, Marc']), ['Marta P.', 'Marc F.', 'Marc Po.', 'Marc Pr.']);
  assert.deepEqual(D.escurcaNoms(['Marta Puig Vila', 'Joan Marc Riu Sants', 'Laia']), ['Marta P.', 'Joan Marc R.', 'Laia']);
  const iguals = D.escurcaNoms(['Puig Vila, Marta', 'Puig Mas, Marta']);
  assert.notEqual(iguals[0], iguals[1]);
});

test('un emoji al costat del nom es conserva, no fa de cognom i no compta per ordenar', () => {
  const l = ['🐸 Zoe', 'Aina 🐶', '👩‍🚀 Biel'];
  assert.deepEqual(D.netejaLlista(l.join('\n')), l);
  assert.equal(D.semblaAmbCognoms(['🐸 Aina Puig', '🐶 Biel Soler', '🦊 Carla Vila']), false);
  assert.deepEqual(D.escurcaNoms(['🐸 Aina Puig', 'Biel Soler 🐶', '🦊 Puig Vila, Carla']), ['🐸 Aina P.', '🐶 Biel S.', '🦊 Carla P.']);
  assert.deepEqual(D.ordenaPerNom(l.map(nom => ({ nom }))).map(a => a.nom), ['Aina 🐶', '👩‍🚀 Biel', '🐸 Zoe']);
  /* Enganxat al nom, una bandera o un número dins d'una tecla també ho són. */
  assert.deepEqual(D.ordenaPerNom(['🐸Zoe', '🇫🇷 Marc', 'Aina', '1️⃣ Biel'].map(nom => ({ nom }))).map(a => a.nom), ['Aina', '1️⃣ Biel', '🇫🇷 Marc', '🐸Zoe']);
  assert.deepEqual(D.escurcaNoms(['🐱Anna Puig', '🇫🇷 Marc Soler', 'Riu Vila, 👩‍🚀Carla']), ['🐱 Anna P.', '🇫🇷 Marc S.', '👩‍🚀 Carla R.']);
});

test('en escurçar un nom no es parteix mai cap emoji', () => {
  const lletres = (t) => Array.from(new Intl.Segmenter('ca').segment(t), x => x.segment);
  const noms = ['Alexandra 🐱 Rodríguez', 'Maximiliana Montserrat 👩‍👩‍👧‍👦 Puigdomènech', `${'👩🏽‍🚀'.repeat(24)} Ot`, `${'🇫🇷'.repeat(24)} Ona`];
  /* Cada lletra o emoji que queda és una de les que hi havia, sencera. */
  const sencer = (curt, nom) => lletres(curt).every(x => x === '…' || x === '.' || lletres(nom).includes(x));
  const curts = D.abreuja(noms);
  assert.equal(curts[0], 'Alexandra 🐱 Rodríg…');
  assert.ok(curts[1].startsWith('Maximiliana M. 👩‍👩‍👧‍👦'));
  curts.forEach((t, i) => assert.ok(sencer(t, noms[i]) && lletres(t).length <= 19, t));
  for (let n = 1; n < 30; n++) noms.forEach(nom => assert.ok(sencer(D.retalla(nom, n), nom) && lletres(D.retalla(nom, n)).length <= n, `${nom} a ${n}`));
  /* També quan dos noms llargs es distingeixen només pel final. */
  D.abreuja(['Maria Antònia Vilaplana 🐸', 'Maria Antònia Vilaplana 🐶']).forEach((t, i, l) => { assert.ok(/🐸|🐶/u.test(t), t); assert.notEqual(l[0], l[1]); });
});

test('la còpia es valida abans d’obrir-la', () => {
  const soc = creaExemple();
  const copia = D.validaFitxer(JSON.parse(JSON.stringify({ tipus: 'sociograma', sociograma: soc })));
  assert.deepEqual(D.calcula(copia).persones.map(p => p.rebudes), D.calcula(soc).persones.map(p => p.rebudes));
  assert.throws(() => D.validaFitxer({}));
  assert.throws(() => D.validaFitxer({ tipus: 'sociograma', sociograma: { alumnes: 3 } }));
  assert.throws(() => D.validaFitxer({ tipus: 'sociograma', versio: 2, sociograma: soc }), /versió més nova/);
});

test('una còpia malmesa es rebutja sencera, sense perdre dades en silenci', () => {
  const bona = creaExemple();
  const [a, b] = bona.alumnes;
  const q = bona.preguntes[0];
  const qui = Object.keys(bona.respostes)[0];
  const amb = (f) => { const c = JSON.parse(JSON.stringify(bona)); f(c); return () => D.validaFitxer({ tipus: 'sociograma', versio: 1, sociograma: c }); };
  assert.doesNotThrow(amb(() => {}));
  const trencades = {
    'dues persones amb el mateix identificador': c => { c.alumnes[1].id = a.id; },
    'dues preguntes amb el mateix identificador': c => { c.preguntes[1].id = q.id; },
    'identificador reservat': c => { c.alumnes[0].id = 'constructor'; },
    'respostes nul·les': c => { c.respostes = null; },
    'respostes en una llista': c => { c.respostes = []; },
    'resposta d’algú que no hi és': c => { c.respostes.zzz = { tries: {} }; },
    'tria algú que no hi és': c => { c.respostes[qui].tries[q.id] = ['zzz']; },
    'tria repetida': c => { c.respostes[qui].tries[q.id] = [b.id, b.id].map(() => c.alumnes.find(x => x.id !== qui).id); },
    'es tria a si mateix': c => { c.respostes[qui].tries[q.id] = [qui]; },
    'més tries de les permeses': c => { c.respostes[qui].tries[q.id] = c.alumnes.filter(x => x.id !== qui).slice(0, 5).map(x => x.id); },
    'pregunta que no hi és': c => { c.respostes[qui].tries.zzz = []; },
    'pregunta amb un nom reservat': c => { c.respostes[qui].tries.constructor = [b.id]; },
    'resposta a la qual falta una pregunta': c => { delete c.respostes[qui].tries[q.id]; },
    'resposta buida': c => { c.respostes[qui].tries = {}; },
    'sentit desconegut': c => { c.preguntes[0].signe = 0; },
    'àmbit desconegut': c => { c.preguntes[0].ambit = 'toString'; },
    'màxim que no és un nombre': c => { c.preguntes[0].max = '3'; },
    'massa gent': c => { c.alumnes = Array.from({ length: 46 }, (_, i) => ({ id: `p${i}`, nom: `P${i}` })); }
  };
  for (const [que, f] of Object.entries(trencades)) assert.throws(amb(f), /malmesa/, que);
});

test('la còpia conserva els equips i els números, si són bons', () => {
  const soc = creaExemple();
  const ids = soc.alumnes.map(x => x.id);
  const bons = { llavor: 3, llista: [ids.slice(0, 13), ids.slice(13)] };
  soc.equips = { ambit: 'amistat', tot: bons, amistat: { ...bons, llista: [ids.slice(0, 10), ids.slice(10)] } };
  soc.numeros = D.numeracio(soc);
  const obre = (s) => D.validaFitxer(JSON.parse(JSON.stringify({ tipus: 'sociograma', versio: 1, sociograma: s })));
  assert.deepEqual(obre(soc).equips, soc.equips);
  assert.deepEqual(obre(soc).numeros, soc.numeros);
  assert.deepEqual(D.equipsActuals(soc), soc.equips.amistat.llista, 'els últims que s’han vist');
  const amb = (llista) => obre({ ...soc, equips: { ambit: 'tot', tot: { ...bons, llista } } }).equips;
  assert.equal(amb([ids.slice(0, 13), ids.slice(12)]), undefined, 'algú surt dues vegades');
  assert.equal(amb([ids.slice(1)]), undefined, 'hi falta algú');
  assert.equal(amb([ids, []]), undefined, 'un equip sense ningú');
  assert.deepEqual(obre({ ...soc, equips: { ambit: 'tot', tot: { ...bons, mida: 4 } } }).equips, { ambit: 'tot', tot: bons }, 'les còpies d’abans, amb la mida, també valen');
  /* Cada selecció de preguntes té els seus equips, i la còpia els porta tots. */
  const [treball, pati] = soc.preguntes.map(q => q.id);
  const [una, dues] = [D.clauEquips(soc, 'tot', [pati]), D.clauEquips(soc, 'tot', [pati, treball])];
  const diversos = { ambit: una, tot: bons, [una]: { ...bons, llavor: 1 }, [dues]: { ...bons, llista: [ids.slice(0, 9), ids.slice(9)] } };
  assert.deepEqual(obre({ ...soc, equips: diversos }).equips, diversos);
  assert.deepEqual(D.equipsActuals({ ...soc, equips: diversos }), bons.llista);
  for (const dolenta of ['tot zzz', `tot ${pati} ${pati}`, `academic ${soc.preguntes.find(q => q.ambit === 'amistat').id}`, 'tria', '__proto__', 'tot ']) {
    assert.deepEqual(obre({ ...soc, equips: { ambit: 'tot', tot: bons, [dolenta]: bons } }).equips, { ambit: 'tot', tot: bons }, `«${dolenta}» no és cap selecció`);
  }
  assert.deepEqual(obre({ ...soc, equips: { ambit: 'constructor', tot: bons, amistat: 'x' } }).equips, { ambit: 'tot', tot: bons });
  assert.equal(D.equipsActuals({ ...soc, alumnes: soc.alumnes.slice(1) }), null, 'si canvia la classe, ja no valen');
});

test('cada selecció de preguntes té la seva clau, i només hi compta el que pot canviar els equips', () => {
  const soc = creaExemple();
  const de = (ambit, signe) => soc.preguntes.filter(q => q.ambit === ambit && q.signe === signe).map(q => q.id);
  const [treball, amistat, rebuig, fora] = [de('academic', 1), de('amistat', 1), de('academic', -1), de(D.FORA, 1)];
  const clau = (ambit, ...tretes) => D.clauEquips(soc, ambit, tretes);
  assert.equal(clau('tot'), 'tot');
  assert.notEqual(clau('tot', treball[0]), clau('tot', treball[1]));
  assert.notEqual(clau('tot', treball[0]), clau('academic', treball[0]));
  assert.equal(clau('tot', treball[0], amistat[1]), clau('tot', amistat[1], treball[0]), 'l’ordre no hi fa res');
  assert.equal(clau('academic', amistat[0], rebuig[0], fora[0]), 'academic', 'ni les d’un altre àmbit, ni els rebuigs, ni les de fora del dibuix');
  /* I és veritat: amb la mateixa clau, les eleccions són les mateixes. */
  const sense = (...ids) => ({ ...soc, preguntes: soc.preguntes.filter(q => !ids.includes(q.id)) });
  assert.deepEqual(D.calcula(sense(amistat[0], rebuig[0], fora[0]), 'academic').pos, D.calcula(soc, 'academic').pos);
  assert.equal(D.origen(soc, 'amistat'), 'Fet amb les eleccions per amistat.');
  const text = (id) => `«${soc.preguntes.find(x => x.id === id).text}»`;
  assert.equal(D.origen(soc, clau('tot', treball[0])), `Fet amb totes les eleccions. Sense comptar-hi aquesta pregunta: ${text(treball[0])}.`);
  assert.equal(D.origen(soc, clau('academic', ...treball)), `Fet amb les eleccions per treballar. Sense comptar-hi aquestes preguntes: ${text(treball[0])} i ${text(treball[1])}.`);
});

test('l’evolució compara la mateixa classe', () => {
  const a = creaExemple();
  const b = D.tornaAPassar(a, 'Segona');
  assert.equal(Object.keys(b.respostes).length, 0);
  b.respostes = JSON.parse(JSON.stringify(a.respostes));
  const vera = b.alumnes.find(x => x.nom === 'Vera').id;
  const q = b.preguntes[0].id;
  Object.entries(b.respostes).slice(0, 3).forEach(([id, r]) => { if (id !== vera) r.tries[q] = [vera]; });
  const ev = D.evolucio(a, b);
  const canvi = ev.canvis.find(e => D.calcula(b).persones[e.i].nom === 'Vera');
  assert.equal(canvi.abans, 0);
  assert.ok(canvi.ara >= 3);
  assert.equal(ev.tothom, true);
});

test('si la segona vegada falta gent, només es compara qui ha respost totes dues', () => {
  const a = creaExemple();
  const b = D.tornaAPassar(a, 'Segona');
  b.respostes = JSON.parse(JSON.stringify(a.respostes));
  Object.keys(b.respostes).slice(0, 8).forEach(id => delete b.respostes[id]);
  const ev = D.evolucio(a, b);
  assert.equal(ev.tothom, false);
  assert.equal(ev.comuns, 17);
  assert.ok(ev.canvis.every(c => c.dif === 0), 'les mateixes respostes no poden semblar cap canvi');
  assert.equal(ev.abans, ev.ara);
  /* Amb menys de mitja classe en comú no se'n pot dir res. */
  assert.equal(ev.prou, true);
  Object.keys(b.respostes).slice(0, 5).forEach(id => delete b.respostes[id]);
  assert.deepEqual([D.evolucio(a, b).comuns, D.evolucio(a, b).prou], [12, false]);
});

test('les plantilles tenen prou eleccions per àmbit', () => {
  for (const p of PLANTILLES) {
    const pot = D.potenciaQuestionari(p.preguntes, 25);
    for (const a of Object.values(pot)) if (a.hiEs) assert.ok(a.prou, p.nom);
    /* La recomanació és de dues preguntes o més per àmbit: només la «Bàsica», que és per anar de pressa, en té una. */
    if (p.clau !== 'basica') for (const a of Object.values(pot)) if (a.hiEs) assert.ok(a.quantes >= 2, `${p.nom}: ${a.quantes}`);
  }
});

test('les plantilles i les idees no acaben mai amb una pregunta negativa', () => {
  for (const p of PLANTILLES) {
    assert.equal(p.preguntes.at(-1).signe, 1, p.nom);
    assert.ok(p.resum.length > 20, `${p.nom}: hi falta per a què serveix`);
  }
  for (const t of TIPUS_PREGUNTA) assert.ok(t.diu && t.per && t.exemples.length, `${t.ambit} ${t.signe}`);
});

test('una pregunta fora del dibuix no canvia cap càlcul, cap grup ni cap lectura', () => {
  const amb = creaExemple();
  const fora = amb.preguntes.filter(q => q.ambit === D.FORA);
  assert.equal(fora.length, 1);
  const sense = JSON.parse(JSON.stringify(amb));
  fora.forEach(q => D.treuPregunta(sense, q.id));
  assert.equal(sense.preguntes.length, amb.preguntes.length - 1);
  for (const ambit of ['tot', 'academic', 'amistat']) {
    const a = D.calcula(amb, ambit);
    const b = D.calcula(sense, ambit);
    for (const camp of ['persones', 'pos', 'neg', 'preguntes', 'participacio', 'correspostes', 'eleccions']) assert.deepEqual(a[camp], b[camp], `${ambit}: ${camp}`);
    const ga = D.detectaGrups(a);
    assert.deepEqual(ga, D.detectaGrups(b));
    assert.deepEqual(D.lectura(amb, a, ga), D.lectura(sense, b, D.detectaGrups(b)));
    assert.deepEqual(D.fiabilitat(a), D.fiabilitat(b));
  }
  assert.deepEqual(D.potenciaQuestionari(amb.preguntes, 26), D.potenciaQuestionari(sense.preguntes, 26));
});

test('una pregunta fora del dibuix diu quants esments té cadascú i qui en destaca', () => {
  const soc = creaExemple();
  const r = D.calcula(soc);
  const [e] = D.esments(soc, r);
  assert.deepEqual(e.qui.map(i => [r.persones[i].nom, e.rebudes[i]]), [['Fatou', 11], ['Jana', 9], ['Vera', 7]]);
  assert.equal(r.persones.find(p => p.nom === 'Vera').rebudes, 0, 'és el cas que explica l’exemple');
  /* Recompte a mà, sense les funcions de l'app. */
  const fatou = soc.alumnes.find(a => a.nom === 'Fatou').id;
  assert.equal(Object.values(soc.respostes).filter(x => x.tries[e.q.id].includes(fatou)).length, 11);
  soc.respostes = {};
  assert.deepEqual(D.esments(soc, D.calcula(soc))[0].qui, []);
});

test('només amb preguntes fora del dibuix no hi ha cap relació', () => {
  const soc = classe(['A', 'B', 'C'], [Q('f', 'fora', 1, 2)], { A: { f: ['B', 'C'] }, B: { f: ['A'] }, C: { f: ['B'] } });
  const r = D.calcula(soc);
  assert.equal(r.hiHaPos, false);
  assert.equal(r.eleccions, 0);
  assert.ok(r.persones.every(p => p.tipus === 'mitja'));
  assert.equal(D.esPositiva(soc.preguntes[0]), false);
  assert.equal(D.nomAmbit('fora'), 'Qualitats');
});

test('la còpia admet preguntes fora del dibuix, sempre en positiu', () => {
  const soc = creaExemple();
  const obre = (f) => { const c = JSON.parse(JSON.stringify(soc)); f(c.preguntes.at(-1)); return D.validaFitxer({ tipus: 'sociograma', versio: 1, sociograma: c }); };
  assert.equal(obre(() => {}).preguntes.at(-1).ambit, D.FORA);
  assert.throws(() => obre(q => { q.signe = -1; }), /malmesa/);
});

test('en tornar-lo a passar, les preguntes fora del dibuix també hi són', () => {
  assert.equal(D.tornaAPassar(creaExemple(), 'Segona').preguntes.at(-1).ambit, D.FORA);
});

test('la força d’un vincle és en quantes preguntes es trien, i si és mútua, el nombre més baix dels dos', () => {
  const soc = classe(['A', 'B', 'C'], [Q('u', 'academic', 1, 2), Q('v', 'academic', 1, 1), Q('w', 'amistat', 1, 2)], {
    A: { u: ['B', 'C'], v: ['B'], w: ['B'] },
    B: { u: ['A'], v: ['A'], w: ['C'] },
    C: { u: ['A'], v: ['B'], w: [] }
  });
  const R = { academic: D.calcula(soc, 'academic'), amistat: D.calcula(soc, 'amistat') };
  const i = (id) => R.academic.index.get(id);
  assert.deepEqual(D.forca(R, i('A'), i('B'), 'mutua'), { academic: 2, amistat: 0 });
  assert.deepEqual(D.forca(R, i('A'), i('C'), 'mutua'), { academic: 1, amistat: 0 });
  assert.deepEqual(D.forca(R, i('A'), i('B'), 'feta'), { academic: 2, amistat: 1 });
  assert.deepEqual(D.forca(R, i('B'), i('C'), 'rebuda'), { academic: 1, amistat: 0 });
  /* És mútua encara que no es triïn a la mateixa pregunta, mentre sigui del mateix àmbit. */
  const creuada = classe(['A', 'B'], [Q('u', 'academic', 1), Q('v', 'academic', 1)], { A: { u: ['B'], v: [] }, B: { u: [], v: ['A'] } });
  const C = { academic: D.calcula(creuada, 'academic'), amistat: D.calcula(creuada, 'amistat') };
  assert.equal(C.academic.correspostes.parelles, 1);
  assert.deepEqual(D.forca(C, C.academic.index.get('A'), C.academic.index.get('B'), 'mutua'), { academic: 1, amistat: 0 });
});

test('la classe petita de la guia ensenya de debò el que s’hi explica', () => {
  const r = D.calcula(creaMini());
  const g = D.detectaGrups(r);
  const nom = (i) => r.persones[i].nom;
  const t = (n) => r.persones.find(p => p.nom === n);
  const [centre, mutua, fora, tancat, pont] = CASOS.map(c => c.qui);
  assert.deepEqual(centre, r.persones.filter(p => p.rebudes === r.maxPos).map(p => p.nom));
  assert.ok(r.pos.mutu[t(mutua[0]).i][t(mutua[1]).i]);
  assert.deepEqual(fora, r.persones.filter(p => !p.rebudes).map(p => p.nom));
  assert.ok(t(fora[0]).emeses > 0, 'ha triat, però ningú no l’ha triat');
  const tancats = g.grups.filter(x => x.tancat);
  assert.equal(tancats.length, 1);
  assert.deepEqual(tancats[0].membres.map(nom).sort(), [...tancat].sort());
  assert.ok(tancats[0].membres.every(i => r.persones.every(p => tancats[0].membres.includes(p.i) || (!r.pos.m[p.i][i] && !r.pos.m[i][p.i]))));
  assert.ok(D.detectaPonts(r, g).map(p => nom(p.i ?? p)).includes(pont[0]));
  assert.ok(new Set(t(pont[0]).mutues.map(i => g.de[i])).size > 1);
});
