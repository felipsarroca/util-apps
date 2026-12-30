/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* El plànol de seients: node --test tests/seients.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/domini.js';
import * as S from '../js/seients.js';
import { creaExemple } from '../js/plantilles.js';
import { planol } from '../js/vista-seients.js';

/* Com ho fa la pantalla: els rebuigs hi compten sempre, siguin de l'àmbit que siguin. */
function prepara(soc, ambit = 'academic') {
  const tot = D.calcula(soc);
  const res = { ...D.calcula(soc, ambit), neg: tot.neg, hiHaNeg: tot.hiHaNeg };
  return { res, grups: D.detectaGrups(res) };
}
/* Una classe petita, amb les tries i els rebuigs que es vulguin: { a: ['b'] }. */
function classe(noms, tria, rebutja = {}) {
  const soc = D.nouSociograma();
  soc.alumnes = noms.map(x => ({ id: x, nom: x.toUpperCase() }));
  soc.preguntes = [D.novaPregunta({ id: 'p', text: 'Amb qui?', signe: 1 }), D.novaPregunta({ id: 'n', text: 'Amb qui no?', signe: -1 })];
  for (const x of noms) soc.respostes[x] = { quan: '', via: 'aqui', tries: { p: tria[x] || [], n: rebutja[x] || [] } };
  return soc;
}
const nota = (res, mida, cols, llista) => S.repassa(res, S.veinatge(S.disposicio(res.n, mida, cols)), llista);

test('cada persona té un lloc, cap taula no passa de la mida triada i no se sobreposen', () => {
  for (const n of [4, 5, 7, 13, 25, 26, 45]) {
    for (const mida of S.MIDES) {
      for (let cols = 1; cols <= S.maxColumnes(n, mida); cols++) {
        const d = S.disposicio(n, mida, cols);
        assert.equal(d.llocs.length, n, `${n} persones, taules de ${mida}`);
        for (const [i, a] of d.llocs.entries()) {
          assert.ok(a.x >= -0.01 && a.y >= -0.01 && a.x + S.LLOC.w <= d.w + 0.01 && a.y + S.LLOC.h <= d.h + 0.01, 'dins del plànol');
          for (const b of d.llocs.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) >= S.LLOC.w - 0.01 || Math.abs(a.y - b.y) >= S.LLOC.h - 0.01, `${n}/${mida}/${cols}: dos llocs damunt`);
          /* Entre taules hi ha passadís. */
          for (const b of d.llocs.filter(x => x.taula !== a.taula)) assert.ok(Math.abs(a.x - b.x) > S.LLOC.w + 20 || Math.abs(a.y - b.y) > S.LLOC.h + 20);
        }
        const gent = d.taules.map((_, t) => d.llocs.filter(l => l.taula === t).length);
        assert.ok(gent.every(k => k <= mida), `${n} persones en taules de ${mida}: ${gent}`);
        /* De dos en dos i si són senars, algú té la taula per a ell sol; amb taules més grans, no passa mai. */
        if (mida > 1 && n > 3) assert.equal(gent.filter(k => k === 1).length, mida === 2 ? n % 2 : 0);
      }
    }
  }
});

test('són veïns els de davant, els del darrere i els de l’altra banda del passadís', () => {
  /* 12 persones de dues en dues, en 3 columnes: dues files. */
  const v = S.veinatge(S.disposicio(12, 2, 3));
  assert.deepEqual(v[0], { taula: [1], prop: [6] }, 'racó de davant: només té algú al darrere');
  assert.deepEqual(v[1], { taula: [0], prop: [2, 7] });
  assert.deepEqual(v[8], { taula: [9], prop: [2, 7] });
  for (const [i, x] of v.entries()) for (const j of [...x.taula, ...x.prop]) assert.ok([...v[j].taula, ...v[j].prop].includes(i), 'val per a tots dos');
});

test('a la classe d’exemple no hi ha cap rebuig entre veïns i tothom té a prop algú que ha triat', () => {
  for (const ambit of ['academic', 'tot']) {
    const { res, grups } = prepara(creaExemple(), ambit);
    for (const mida of S.MIDES) {
      const cols = S.columnesPer(res.n, mida, 980, 400);
      const llista = S.proposaSeients(res, grups, S.disposicio(res.n, mida, cols));
      assert.deepEqual([...llista].sort((a, b) => a - b), res.persones.map(p => p.i));
      assert.deepEqual(nota(res, mida, cols, llista), { rebuigs: [], veins: [], sols: [] }, `${ambit}, taules de ${mida}`);
    }
  }
});

test('els criteris es compleixen per ordre: primer els rebuigs i després les tries', () => {
  /* En una classe de sis es poden provar totes les maneres de seure. */
  const totes = (l) => (l.length < 2 ? [l] : l.flatMap((x, k) => totes([...l.slice(0, k), ...l.slice(k + 1)]).map(r => [x, ...r])));
  const rnd = D.atzar(5);
  const noms = ['a', 'b', 'c', 'd', 'e', 'f'];
  for (let c = 0; c < 6; c++) {
    const tria = {};
    const rebutja = {};
    for (const x of noms) {
      const altres = noms.filter(y => y !== x).sort(() => rnd() - 0.5);
      tria[x] = altres.slice(0, 1);
      rebutja[x] = altres.slice(1, 1 + Math.floor(rnd() * 3));
    }
    const { res, grups } = prepara(classe(noms, tria, rebutja), 'tot');
    for (const [mida, cols] of [[2, 3], [2, 1], [1, 3]]) {
      const valor = (l) => { const r = nota(res, mida, cols, l); return [r.rebuigs.length, r.veins.length, r.sols.length]; };
      const compara = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
      const millor = totes(res.persones.map(p => p.i)).map(valor).sort(compara)[0];
      const surt = valor(S.proposaSeients(res, grups, S.disposicio(6, mida, cols)));
      assert.deepEqual(surt, millor, `classe ${c}, taules de ${mida} en ${cols} columnes`);
    }
  }
});

test('qui té el lloc fixat no es mou, tampoc en canviar les taules', () => {
  const { res, grups } = prepara(creaExemple());
  const cols = 4;
  let estat = S.ambMida({ ara: null, altres: [], llavor: 1 }, 2, res, grups, cols);
  const davant = estat.ara.llista[0];
  const altre = estat.ara.llista[5];
  estat = { ...estat, ara: S.fixa(S.fixa(estat.ara, davant), altre) };
  const nou = S.unsAltresSeients(estat, res, grups);
  assert.equal(nou.ara.llista[0], davant);
  assert.equal(nou.ara.llista[5], altre);
  assert.deepEqual(nou.ara.fixos, [davant, altre]);
  /* Taules d'una persona: continua a la primera fila i al mateix costat. */
  const sols = S.ambMida(nou, 1, res, grups, 6);
  assert.ok(sols.ara.llista.indexOf(davant) < 2);
  assert.deepEqual(S.fixa(nou.ara, davant).fixos, [altre], 'i es pot tornar a alliberar');
});

test('cap plànol no es perd: propostes, retocs, mides i columnes', () => {
  const { res, grups } = prepara(creaExemple());
  const inici = S.ambMida({ ara: null, altres: [], llavor: 1 }, 2, res, grups, 4);
  const retocat = { ...inici, ara: S.canviaLlocs(inici.ara, inici.ara.llista[0], inici.ara.llista[9]) };
  assert.equal(retocat.ara.llista[9], inici.ara.llista[0]);
  const una = S.unsAltresSeients(retocat, res, grups);
  assert.notDeepEqual(una.ara.llista, retocat.ara.llista);
  assert.deepEqual(S.anteriorsSeients(una).ara, retocat.ara);
  /* Una altra proposta mai no és pitjor en rebuigs, veïns ni gent sola. */
  const r = nota(res, 2, 4, una.ara.llista);
  assert.deepEqual([r.rebuigs.length, r.veins.length, r.sols.length], [0, 0, 0]);
  /* Mirar taules de quatre i tornar-hi: hi ha el que s'havia deixat. */
  const quatre = S.ambMida(una, 4, res, grups, 4);
  assert.equal(quatre.ara.mida, 4);
  assert.deepEqual(S.ambMida(quatre, 2, res, grups, 3).ara, una.ara);
  /* Si el docent hi ha tocat, en canviar les columnes les taules es queden com eren. */
  assert.deepEqual(S.ambColumnes(retocat, 3, res, grups).ara, { ...retocat.ara, cols: 3 });
});

test('una proposta millor val encara que a cada taula hi hagi la mateixa gent', () => {
  /* A i B tenen el lloc fixat a la primera taula, i A té just al darrere C, amb qui té un rebuig. */
  const { res, grups } = prepara(classe(['a', 'b', 'c', 'd'], {}, { a: ['c'] }), 'tot');
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(x => res.index.get(x));
  const ara = { mida: 2, cols: 1, llista: [a, b, c, d], fixos: [a, b], tocat: true };
  assert.equal(nota(res, 2, 1, ara.llista).veins.length, 1);
  const nou = S.unsAltresSeients({ ara, altres: [], llavor: 1 }, res, grups);
  assert.deepEqual(nou.ara.llista, [a, b, d, c]);
  assert.deepEqual(nou.altres, [ara]);
  /* Si ja està bé i no n'hi ha cap més, es queda la que hi ha. */
  assert.equal(S.unsAltresSeients(nou, res, grups).ara, nou.ara);
});

test('al plànol, dos noms que comencen igual es continuen distingint', () => {
  const text = [];
  globalThis.Node = class { setAttribute() {} append() {} };
  globalThis.document = { createElementNS: () => new Node(), createTextNode: (t) => { text.push(t); return new Node(); } };
  const noms = ['abcdefghijklmnopqrs', 'abcdefghijklmnopqrt', 'Maria del Carme Vila', 'Ona 👩‍🎓'];
  planol({ d: S.disposicio(4, 2, 2), llista: [0, 1, 2, 3], noms });
  for (const nom of noms) assert.ok(text.join(' ').includes(nom), nom);
  delete globalThis.document;
  delete globalThis.Node;
});

test('en una classe on tothom es rebutja, surt un plànol igualment i ho diu', () => {
  const noms = ['a', 'b', 'c', 'd'];
  const { res, grups } = prepara(classe(noms, { a: ['b'] }, Object.fromEntries(noms.map(x => [x, noms.filter(y => y !== x && !(x === 'a' && y === 'b'))]))), 'tot');
  const llista = S.proposaSeients(res, grups, S.disposicio(4, 2, 2));
  assert.equal(new Set(llista).size, 4);
  assert.equal(nota(res, 2, 2, llista).rebuigs.length, 2);
});

test('si la classe canvia, el plànol s’adapta i la resta no es mou', () => {
  const soc = classe(['a', 'b', 'c', 'd', 'e'], {});
  soc.seients = { ambit: 'academic', academic: { mida: 1, cols: 3, llista: ['e', 'd', 'c', 'b', 'a'], fixos: ['d', 'b'], llavor: 1, tocat: true } };
  const amb = (ids) => D.seientsDe({ ...soc, alumnes: ids.map(id => ({ id, nom: id })) }, 'academic');
  assert.deepEqual(amb(['a', 'b', 'c', 'd', 'e']).llista, ['e', 'd', 'c', 'b', 'a']);
  assert.deepEqual(amb(['a', 'b', 'c', 'e', 'x']).llista, ['e', 'x', 'c', 'b', 'a'], 'qui és nou va al lloc buit');
  assert.deepEqual(amb(['a', 'b', 'c', 'd', 'e', 'x']).llista, ['e', 'd', 'c', 'b', 'a', 'x']);
  assert.deepEqual(amb(['a', 'b', 'c', 'e']).llista, ['e', 'a', 'c', 'b'], 'només es mou qui era al final');
  assert.deepEqual(amb(['a', 'b', 'c', 'e']).fixos, ['b']);
  assert.deepEqual(amb(['b']).llista, ['b']);
  assert.equal(D.seientsDe(soc, 'amistat'), null);
  assert.equal(D.seientsDe({ ...soc, seients: undefined }, 'academic'), null);
});

test('la còpia porta el plànol i no accepta el que no quadra', () => {
  const soc = creaExemple();
  delete soc.exemple;
  const ids = soc.alumnes.map(a => a.id);
  const pla = { mida: 2, cols: 4, llista: ids, fixos: [ids[3]], llavor: 2, tocat: true };
  const torna = (seients) => D.validaFitxer(JSON.parse(JSON.stringify({ tipus: 'sociograma', versio: 1, sociograma: { ...soc, seients } }))).seients;
  assert.deepEqual(torna({ ambit: 'academic', gir: true, academic: pla }), { ambit: 'academic', gir: true, academic: pla });
  for (const mal of [{ ...pla, mida: 9 }, { ...pla, cols: 0 }, { ...pla, llista: [...ids.slice(1), ids[1]] }, { ...pla, fixos: ['ningú'] }, { ...pla, llista: 'res' }, null]) {
    assert.equal(torna({ ambit: 'academic', academic: mal }), undefined);
  }
  /* Un plànol d'abans d'un canvi a la classe no es perd: s'hi adapta, com a la pantalla. */
  assert.deepEqual(torna({ ambit: 'academic', academic: { ...pla, llista: ids.slice(1) } }).academic.llista, [...ids.slice(1), ids[0]]);
  assert.deepEqual(torna({ ambit: 'academic', academic: { ...pla, llista: ['algu', ...ids], fixos: ['algu'] } }).academic, { ...pla, llista: [ids.at(-1), ...ids.slice(0, -1)], fixos: [] });
  assert.equal(torna({ ambit: 'inventat', inventat: pla }), undefined);
});
