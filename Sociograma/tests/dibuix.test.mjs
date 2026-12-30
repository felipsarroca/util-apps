/* SPDX-License-Identifier: AGPL-3.0-or-later */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/domini.js';
import * as L from '../js/disposicio.js';
import * as E from '../js/equips.js';
import { creaExemple, preguntesDe } from '../js/plantilles.js';
import { disposa, gomes, gruix, ordreMatriu, quantesPreguntes } from '../js/grafic.js';

const soc = creaExemple();
const res = D.calcula(soc);
const grups = D.detectaGrups(res);
const mida = { W: 920, H: 560 };

const solapen = (l) => {
  let k = 0;
  l.pos.forEach((p, i) => l.pos.forEach((q, j) => {
    if (j <= i) return;
    if (Math.hypot(p.x - q.x, p.y - q.y) < l.capses[i].r + l.capses[j].r) k++;
  }));
  return k;
};
const dins = (l) => l.pos.every(p => p.x > 0 && p.x < l.W && p.y > 0 && p.y < l.H && Number.isFinite(p.x + p.y));

test('les franges cobreixen tots els valors sense forats', () => {
  for (let max = 1; max <= 30; max++) {
    const f = L.franges(max);
    assert.equal(f[0].a, max);
    assert.equal(f[f.length - 1].de, 1);
    for (let k = 1; k < f.length; k++) assert.equal(f[k].a, f[k - 1].de - 1);
    assert.ok(f.every(x => x.de <= x.a));
  }
});

test('diana: cadascú al seu anell i qui no té eleccions, fora', () => {
  const t0 = performance.now();
  const l = L.diana(res, grups, mida);
  const ms = performance.now() - t0;
  assert.ok(ms < 2500, `${ms} ms`);
  assert.ok(dins(l));
  assert.equal(solapen(l), 0);
  const ro = (i, a) => Math.hypot((l.pos[i].x - l.cx) / a.rx, (l.pos[i].y - l.cy) / a.ry);
  res.persones.forEach(p => {
    if (p.rebudes === 0) return assert.ok(ro(p.i, l.anells.at(-1)) > 1, p.nom);
    const k = l.anells.findIndex(a => p.rebudes >= a.de && p.rebudes <= a.a);
    assert.ok(ro(p.i, l.anells[k]) <= 1.001, `${p.nom} surt del seu anell`);
    if (k) assert.ok(ro(p.i, l.anells[k - 1]) >= 0.999, `${p.nom} entra a l'anell de dins`);
  });
});

test('diana: ningú no tapa ningú, encara que gairebé tothom sigui al centre', () => {
  for (const n of [6, 8, 14, 26, 38]) {
    for (const estrelles of [0.25, 0.6]) {
      const alumnes = Array.from({ length: n }, (_, i) => ({ id: `a${i}`, nom: i % 3 ? `Pol ${i}` : `Maria del Carme ${i}` }));
      const s = D.nouSociograma({ alumnes, preguntes: [D.novaPregunta({ id: 'q' }), D.novaPregunta({ id: 'r', ambit: 'amistat' })] });
      const rnd = D.atzar(n * 10 + estrelles * 100);
      const tria = (a) => alumnes.filter(b => b !== a).map(b => [b.id, rnd() - (alumnes.indexOf(b) < n * estrelles ? 0.8 : 0)]).sort((x, y) => x[1] - y[1]).slice(0, 3).map(x => x[0]);
      alumnes.forEach(a => { s.respostes[a.id] = { tries: { q: tria(a), r: tria(a) } }; });
      const r = D.calcula(s);
      const k = L.espai(r.persones.map(p => p.curt), mida.W, mida.H);
      const l = L.diana(r, D.detectaGrups(r), { W: mida.W * k, H: mida.H * k });
      assert.ok(dins(l));
      assert.equal(solapen(l), 0, `${n} persones, ${estrelles}`);
    }
  }
});

test('grups i mapa: tothom dins del dibuix i sense tapar-se', () => {
  const x = L.xarxa(res, grups, mida);
  assert.ok(dins(x));
  assert.equal(solapen(x), 0);
  const ac = D.calcula(soc, 'academic');
  const am = D.calcula(soc, 'amistat');
  const m = L.mapa(res, res.persones.map((p, i) => ({ x: ac.persones[i].rebudes, y: am.persones[i].rebudes })), mida);
  assert.ok(dins(m));
  assert.equal(solapen(m), 0);
});

test('el dibuix és idèntic cada vegada i aguanta classes extremes', () => {
  assert.deepEqual(L.diana(res, grups, mida).pos, L.diana(res, grups, mida).pos);
  for (const n of [1, 2, 3, 12, 35]) {
    const alumnes = Array.from({ length: n }, (_, i) => ({ id: `a${i}`, nom: `Persona ${i}` }));
    const s = D.nouSociograma({ alumnes, preguntes: [D.novaPregunta({ id: 'q' })] });
    const r = D.calcula(s);
    const g = D.detectaGrups(r);
    assert.ok(dins(L.diana(r, g, mida)), `buida ${n}`);
    assert.ok(dins(L.xarxa(r, g, mida)), `buida ${n}`);
    const rnd = D.atzar(n);
    alumnes.forEach(a => { s.respostes[a.id] = { tries: D.netejaRespostes(s, a.id, { q: alumnes.map(b => b.id).sort(() => rnd() - 0.5) }) }; });
    const r2 = D.calcula(s);
    const g2 = D.detectaGrups(r2);
    assert.ok(dins(L.diana(r2, g2, mida)), `plena ${n}`);
    assert.ok(dins(L.xarxa(r2, g2, mida)), `plena ${n}`);
  }
});

test('equips: tothom surt una vegada, mides iguals, cap rebuig i ningú sol', () => {
  const de = (n, mida) => E.mides(n, E.quantsEquips(n, mida));
  assert.deepEqual(de(26, 4), [4, 4, 4, 4, 4, 3, 3]);
  assert.deepEqual(de(25, 4), [5, 4, 4, 4, 4, 4]);
  assert.deepEqual(de(3, 4), [3]);
  assert.deepEqual(de(7, 2), [3, 2, 2]);
  assert.deepEqual(E.mides(26, 2), [13, 13], 'mitja classe');
  assert.deepEqual(E.mides(45, 4), [12, 11, 11, 11]);
  for (let n = 3; n <= 45; n++) {
    for (const mida of [2, 3, 4, 5, 6]) assert.ok(E.quantsEquips(n, mida) >= 1 && E.quantsEquips(n, mida) <= E.maxEquips(n));
    for (let quants = 1; quants <= E.maxEquips(n); quants++) {
      const m = E.mides(n, quants);
      assert.equal(m.reduce((a, b) => a + b), n);
      assert.ok(Math.min(...m) >= 2, `${n} en ${quants}: ningú no fa equip tot sol`);
      assert.ok(Math.max(...m) - Math.min(...m) <= 1);
    }
  }
  for (const mida of [2, 3, 4, 5]) {
    const t0 = performance.now();
    const eq = E.proposa(res, grups, E.quantsEquips(res.n, mida), 1);
    assert.ok(performance.now() - t0 < 3000);
    assert.deepEqual(eq.flat().sort((a, b) => a - b), res.persones.map(p => p.i));
    const m = eq.map(e => e.length);
    assert.ok(Math.max(...m) - Math.min(...m) <= 1);
    const v = E.valora(res, grups, eq);
    assert.equal(v.rebuigs, 0, `mida ${mida}: ${v.rebuigs} rebuigs`);
    if (mida >= 3) assert.ok(v.sols.length <= 1, `mida ${mida}: ${v.sols.map(i => res.persones[i].nom)}`);
  }
});

test('equips: «Una altra proposta» ajunta gent diferent sense perdre el que és important', () => {
  const clau = (e) => { const v = E.valora(res, grups, e); return [v.rebuigs, v.sols.length]; };
  const parelles = (eq) => eq.flatMap(e => e.flatMap((a, k) => e.slice(k + 1).map(b => `${Math.min(a, b)}-${Math.max(a, b)}`)));
  const firma = (eq) => eq.map(e => e.join('-')).sort().join('|');
  for (const quants of [5, 7, 9]) {
    const vistes = [E.proposa(res, grups, quants, 1)];
    for (let llavor = 2; llavor <= 4; llavor++) {
      const nova = E.proposa(res, grups, quants, llavor, vistes);
      assert.deepEqual(clau(nova), clau(vistes[0]), `${quants} equips, proposta ${llavor}: ni més rebuigs ni més gent sola`);
      const abans = new Set(parelles(vistes.at(-1)));
      const repetides = parelles(nova).filter(p => abans.has(p)).length / parelles(nova).length;
      /* L'exemple surt en un ordre diferent cada vegada: en 225 propostes, el màxim ha estat del 40 %. Abans n'eren un 70 %. */
      assert.ok(repetides < 0.5, `${quants} equips, proposta ${llavor}: ${Math.round(100 * repetides)} % de parelles com a l’anterior`);
      assert.ok(vistes.every(v => firma(v) !== firma(nova)), 'no en surt cap de repetida');
      vistes.push(nova);
    }
  }
});

test('equips: cap proposta ni cap retoc no es perd', () => {
  const copia = (x) => JSON.parse(JSON.stringify(x));
  let estat = E.ambNombre({ equips: null, altres: [], llavor: 1 }, 6, res, grups);
  assert.equal(estat.equips.length, 6);
  assert.deepEqual(estat.altres, [], 'encara no n’hi ha cap altra');
  /* El docent canvia dues persones a mà. */
  const [x, y] = [estat.equips[0][0], estat.equips[3][1]];
  const retocats = E.intercanvia(estat.equips, x, y);
  assert.ok(retocats[0].includes(y) && retocats[3].includes(x));
  assert.deepEqual(retocats.flat().sort((a, b) => a - b), res.persones.map(p => p.i));
  estat = { ...estat, equips: retocats };
  const guardats = copia(retocats);
  /* Tornar a prémer el mateix nombre no refà res. */
  assert.equal(E.ambNombre(estat, 6, res, grups), estat);
  /* Mirar-ne set i tornar a sis: hi ha els sis d'abans, amb els retocs. */
  estat = E.ambNombre(estat, 7, res, grups);
  assert.equal(estat.equips.length, 7);
  const set = copia(estat.equips);
  estat = E.ambNombre(estat, 6, res, grups);
  assert.deepEqual(estat.equips, guardats);
  assert.deepEqual(estat.altres, [set]);
  /* I «Proposta anterior» fa la volta per totes, sense perdre'n ni repetir-ne cap. */
  const nova = E.unaAltra(estat, res, grups);
  assert.notDeepEqual(nova.equips, guardats);
  assert.equal(nova.altres.length, 2);
  let volta = nova;
  const vistes = [];
  for (let k = 0; k < 3; k++) { vistes.push(JSON.stringify(volta.equips)); volta = E.anterior(volta); }
  assert.deepEqual(volta, nova);
  assert.equal(new Set(vistes).size, 3);
  assert.deepEqual(E.anterior(nova).equips, guardats, 'primer, la que hi havia just abans');
  assert.deepEqual(guardats, copia(retocats), 'cap operació no toca les que ja s’han vist');
});

test('equips: si no en surt cap altra d’igual de bona, es queda la que hi havia', () => {
  /* Dues parelles que només es trien entre elles: no hi ha cap altra manera de repartir-les. */
  const soc = D.nouSociograma({ alumnes: ['a', 'b', 'c', 'd'].map(id => ({ id, nom: id })), preguntes: [{ id: 'q', text: 'q', ambit: 'academic', signe: 1, max: 3 }] });
  for (const [qui, tria] of [['a', 'b'], ['b', 'a'], ['c', 'd'], ['d', 'c']]) soc.respostes[qui] = { tries: { q: [tria] } };
  const r = D.calcula(soc);
  const g = D.detectaGrups(r);
  const estat = E.ambNombre({ equips: null, altres: [], llavor: 1 }, 2, r, g);
  const nova = E.unaAltra(estat, r, g);
  assert.equal(nova.equips, estat.equips);
  assert.deepEqual(nova.altres, []);
  assert.ok(nova.llavor > estat.llavor, 'la pròxima vegada en buscarà una altra');
});

test('equips: mitja classe també surt, i de pressa, amb 45 persones', () => {
  const rnd = D.atzar(45);
  const alumnes = Array.from({ length: 45 }, (_, i) => ({ id: `p${i}`, nom: `P${i}` }));
  const Q = (id, signe) => ({ id, text: id, ambit: 'academic', signe, max: 3 });
  const tres = (jo) => alumnes.map(a => a.id).filter(id => id !== jo).sort(() => rnd() - 0.5).slice(0, 3);
  const s = D.nouSociograma({ id: 's', alumnes, preguntes: [Q('si', 1), Q('no', -1)], respostes: Object.fromEntries(alumnes.map(a => { const [x, y, z] = tres(a.id); return [a.id, { tries: { si: [x, y], no: [z] } }]; })) });
  const r = D.calcula(s);
  const g = D.detectaGrups(r);
  for (const quants of [2, 3]) {
    const t0 = performance.now();
    const eq = E.proposa(r, g, quants, 1);
    assert.ok(performance.now() - t0 < 8000);
    assert.deepEqual(eq.map(e => e.length), E.mides(45, quants));
    assert.deepEqual(eq.flat().sort((a, b) => a - b), r.persones.map(p => p.i));
    const atzar = E.mides(45, quants).map((t, k, l) => r.persones.map(p => p.i).slice(l.slice(0, k).reduce((a, b) => a + b, 0)).slice(0, t));
    const [millor, qualsevol] = [E.valora(r, g, eq), E.valora(r, g, atzar)];
    assert.ok(millor.rebuigs < qualsevol.rebuigs / 2, `${quants} equips: ${millor.rebuigs} rebuigs, i a l’atzar ${qualsevol.rebuigs}`);
  }
});

test('la matriu es pot ordenar per grups, pel nom o de més a menys', () => {
  const nom = (l) => l.map(i => res.persones[i].nom);
  for (const com of ['grups', 'az', 'mes']) assert.deepEqual([...ordreMatriu(res, grups, com, 'pos', true)].sort((a, b) => a - b), res.persones.map(p => p.i), com);
  assert.deepEqual(nom(ordreMatriu(res, grups, 'az', 'pos', true)), res.persones.map(p => p.nom).sort((a, b) => a.localeCompare(b, 'ca')));
  const baixa = (l, camp) => l.every((i, k) => !k || res.persones[l[k - 1]][camp] >= res.persones[i][camp]);
  assert.ok(baixa(ordreMatriu(res, grups, 'mes', 'pos', true), 'rebudes'));
  assert.ok(baixa(ordreMatriu(res, grups, 'mes', 'neg', true), 'rebuigs'));
  assert.equal(nom(ordreMatriu(res, grups, 'mes', 'neg', true))[0], 'Hugo');
  /* Amb els noms amagats, qui empata surt pel número: l'ordre alfabètic donaria pistes. */
  const l = ordreMatriu(res, grups, 'mes', 'pos', false);
  assert.ok(l.every((i, k) => !k || res.persones[l[k - 1]].rebudes > res.persones[i].rebudes || l[k - 1] < i));
});

test('equips: barregen els grups i cuiden qui ningú no ha triat', () => {
  const eq = E.proposa(res, grups, 7, 1);
  const dUnSolGrup = eq.filter(e => grups.de[e[0]] >= 0 && e.every(i => grups.de[i] === grups.de[e[0]]));
  assert.ok(dUnSolGrup.length <= 1, `${dUnSolGrup.length} equips fets d’un sol grup`);
  for (const p of res.persones.filter(x => !x.rebudes)) {
    const e = eq.find(x => x.includes(p.i));
    assert.ok(e.some(j => res.pos.m[p.i][j] && res.persones[j].rebudes > res.pos.mitjana), `${p.nom} no té ningú amb bona acceptació`);
    assert.equal(e.filter(j => !res.persones[j].rebudes).length, 1);
  }
  /* De cinc en cinc, un grup tancat de quatre s'amplia en lloc de trencar-se. */
  const cinc = E.proposa(res, grups, E.quantsEquips(res.n, 5), 1);
  const quatre = grups.grups.find(g => g.tancat && g.membres.length === 4);
  assert.ok(cinc.some(e => e.length > quatre.membres.length && quatre.membres.every(i => e.includes(i))));
});

/* Totes les maneres de repartir la gent en equips de la mateixa mida. */
function* reparticions(gent, mida) {
  if (!gent.length) { yield []; return; }
  const [primer, ...resta] = gent;
  const tria = function* (l, k) {
    if (!k) { yield []; return; }
    for (let i = 0; i <= l.length - k; i++) for (const t of tria(l.slice(i + 1), k - 1)) yield [l[i], ...t];
  };
  for (const altres of tria(resta, mida - 1)) for (const r of reparticions(resta.filter(x => !altres.includes(x)), mida)) yield [[primer, ...altres], ...r];
}

test('equips: primer, els mínims rebuigs; després, la mínima gent sense ningú que hagi triat', () => {
  const Q = (id, signe) => ({ id, text: id, ambit: 'academic', signe, max: 0 });
  const prova = (n, mida, si, no) => {
    const alumnes = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, nom: `P${i}` }));
    const tries = (f, i) => alumnes.filter((_, j) => j !== i && f(i, j)).map(a => a.id);
    const s = D.nouSociograma({ id: 's', alumnes, preguntes: [Q('si', 1), Q('no', -1)], respostes: Object.fromEntries(alumnes.map((a, i) => [a.id, { tries: { si: tries(si, i), no: tries(no, i) } }])) });
    const r = D.calcula(s);
    const g = D.detectaGrups(r);
    const clau = (e) => { const v = E.valora(r, g, e); return [v.rebuigs, v.sols.length]; };
    const millor = [...reparticions(r.persones.map(p => p.i), mida)].map(clau).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0];
    assert.deepEqual(clau(E.proposa(r, g, n / mida, 1)), millor, `${n} de ${mida}`);
    return millor;
  };
  /* Parelles que s'han triat, però amb un rebuig: val més separar-les si així no n'hi ha cap. */
  const parella = (i, j) => i >> 1 === j >> 1;
  const sense = ['1-2', '2-3', '3-4', '4-5', '0-5'];
  assert.deepEqual(prova(6, 2, parella, (i, j) => i < j && !sense.includes(`${i}-${j}`)), [0, 6]);
  /* Una cadena on cadascú tria els dos del costat: només hi ha una manera de fer parelles sense que ningú quedi sol. */
  const n = 26;
  const alumnes = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, nom: `P${i}` }));
  const cadena = D.calcula(D.nouSociograma({ id: 'c', alumnes, preguntes: [Q('si', 1)], respostes: Object.fromEntries(alumnes.map((a, i) => [a.id, { tries: { si: [i - 1, i + 1].filter(j => j >= 0 && j < n).map(j => `p${j}`) } }])) }));
  const colles = D.detectaGrups(cadena);
  for (const llavor of [1, 2, 3]) assert.equal(E.valora(cadena, colles, E.proposa(cadena, colles, n / 2, llavor)).sols.length, 0, `cadena, proposta ${llavor}`);
  const rnd = D.atzar(7);
  const taula = (p) => { const m = Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => rnd() < p)); return (i, j) => m[i][j]; };
  for (let k = 0; k < 60; k++) prova(...[[6, 2], [8, 4], [9, 3], [8, 2]][k % 4], taula(0.3), taula(0.15 + 0.1 * (k % 3)));
});

test('mapa: cadascú és dins de la casella dels seus valors, també en classes grans', () => {
  const comprova = (r, valors, opc, nom) => {
    const m = L.mapa(r, valors, { ...mida, ...opc });
    r.persones.forEach((p, i) => {
      const q = m.pos[i];
      const c = m.cols.find(b => q.x > b.x0 && q.x < b.x1);
      const f = m.files.find(b => q.y > b.y0 && q.y < b.y1);
      assert.ok(valors[i].x >= c.de && valors[i].x <= c.a, `${nom}: ${p.nom} té ${valors[i].x} i surt a ${c.de}-${c.a}`);
      assert.ok(valors[i].y >= f.de && valors[i].y <= f.a, `${nom}: ${p.nom} té ${valors[i].y} i surt a ${f.de}-${f.a}`);
      r.persones.forEach((_, j) => { if (j > i) assert.ok(Math.hypot(q.x - m.pos[j].x, q.y - m.pos[j].y) >= 24, `${nom}: ${i} i ${j} es tapen`); });
    });
  };
  const ac = D.calcula(soc, 'academic');
  const am = D.calcula(soc, 'amistat');
  comprova(res, res.persones.map((_, i) => ({ x: ac.persones[i].rebudes, y: am.persones[i].rebudes })), { comunes: true }, 'àmbits');
  comprova(res, res.persones.map(p => ({ x: p.rebudes, y: p.rebuigs })), {}, 'signes');
  const gran = { persones: Array.from({ length: 35 }, (_, i) => ({ i, nom: `Nom llarg ${i}` })) };
  const rnd = D.atzar(5);
  comprova(gran, gran.persones.map(() => ({ x: Math.floor(rnd() * 5), y: Math.floor(rnd() * 3) })), { comunes: true }, '35 persones');
  comprova(gran, gran.persones.map(() => ({ x: 3, y: 0 })), {}, '35 iguals');
});

test('als grups, passar d’eleccions a rebuigs no mou ningú i hi ha lloc per als dos cercles', () => {
  const R = { tot: res, academic: D.calcula(soc, 'academic'), amistat: D.calcula(soc, 'amistat') };
  const vista = { tipus: 'grups', ambit: 'tot', signe: 'pos', mapa: 'ambits' };
  const l = disposa(R, grups, vista, 920, 560);
  assert.equal(disposa(R, grups, { ...vista, signe: 'neg' }, 920, 560), l);
  res.persones.forEach((p, i) => assert.ok(l.capses[i].r >= L.radi(p.rebuigs, res.maxNeg) && l.capses[i].r >= L.radi(p.rebudes, res.maxPos)));
});

test('cada sociograma té les seves posicions, encara que la vista i la mida siguin iguals', () => {
  const vista = { tipus: 'diana', ambit: 'tot', signe: 'pos', mapa: 'ambits' };
  const fes = (n) => {
    const alumnes = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, nom: `P${i}` }));
    const s = D.nouSociograma({ alumnes, preguntes: [{ id: 'q', text: 'q', ambit: 'academic', signe: 1, max: 3 }] });
    alumnes.forEach((a, i) => { s.respostes[a.id] = { quan: '', via: 'paper', tries: { q: [`p${(i + 1) % n}`] } }; });
    const R = { tot: D.calcula(s, 'tot'), academic: D.calcula(s, 'academic'), amistat: D.calcula(s, 'amistat') };
    return [R, D.detectaGrups(R.tot)];
  };
  const [gran, petit, canviat] = [fes(12), fes(5), fes(12)];
  const l = disposa(...gran, vista, 1000, 600);
  assert.equal(l.pos.length, 12);
  assert.equal(disposa(...petit, vista, 1000, 600).pos.length, 5);
  assert.notEqual(disposa(...canviat, vista, 1000, 600), l);
  assert.equal(disposa(...gran, vista, 1000, 600), l);
});

const totes = (s) => ({ tot: D.calcula(s), academic: D.calcula(s, 'academic'), amistat: D.calcula(s, 'amistat') });

test('les gomes no canvien amb una pregunta fora del dibuix ni si n’hi ha una per àmbit', () => {
  /* Una sola pregunta positiva de cada àmbit. */
  const una = JSON.parse(JSON.stringify(soc));
  una.preguntes.filter((q, k, l) => D.esPositiva(q) && l.findIndex(x => D.esPositiva(x) && x.ambit === q.ambit) !== k).forEach(q => D.treuPregunta(una, q.id));
  assert.deepEqual(una.preguntes.map(q => [q.ambit, q.signe].join(' ')), ['academic 1', 'amistat 1', 'academic -1', 'amistat -1', 'fora 1']);
  const sense = JSON.parse(JSON.stringify(una));
  sense.preguntes.filter(q => q.ambit === D.FORA).forEach(q => D.treuPregunta(sense, q.id));
  const R = totes(una);
  for (const ambit of ['tot', 'academic', 'amistat']) {
    for (const signe of ['pos', 'neg']) {
      const vista = { ambit, signe };
      const l = gomes(R, vista);
      assert.ok(l.length > 10);
      assert.deepEqual(l, gomes(totes(sense), vista));
      assert.equal(quantesPreguntes(R, vista), 1);
      assert.ok(l.every(g => gruix(g, 1) === (g.mutu ? 3.2 : 1.7)));
    }
  }
});

test('amb unes quantes preguntes per àmbit, més gruixuda vol dir més coincidències', () => {
  const embut = D.nouSociograma({ alumnes: soc.alumnes, preguntes: preguntesDe('situacions') });
  const [treball, amistat] = soc.preguntes;
  for (const [id, r] of Object.entries(soc.respostes)) embut.respostes[id] = { tries: Object.fromEntries(embut.preguntes.map(q => [q.id, r.tries[q.ambit === 'academic' ? treball.id : amistat.id].slice(0, q.max)])) };
  const R = totes(embut);
  const vista = { ambit: 'tot', signe: 'pos' };
  assert.equal(quantesPreguntes(R, vista), 3);
  const l = gomes(R, vista);
  const mutues = l.filter(g => g.mutu);
  /* Recompte a mà: en quantes preguntes de l'àmbit cadascú ha triat l'altre, i el mínim de tots dos. */
  const id = (i) => R.tot.persones[i].id;
  const cops = (a, b, ambit) => embut.preguntes.filter(q => q.ambit === ambit && embut.respostes[id(a)]?.tries[q.id].includes(id(b))).length;
  for (const g of mutues) assert.equal(g.forca, Math.min(cops(g.a, g.b, g.tipus), cops(g.b, g.a, g.tipus)));
  assert.deepEqual([...new Set(mutues.map(g => g.forca))].sort(), [1, 2, 3]);
  for (let n = 2; n <= 12; n++) {
    const gruixos = Array.from({ length: n }, (_, k) => gruix({ mutu: true, forca: k + 1 }, n));
    assert.ok(gruixos.every((x, k) => !k || x > gruixos[k - 1] + 0.25), `${n} preguntes: cada coincidència es veu`);
    assert.ok(gruixos.at(-1) <= 5.61);
    assert.ok(gruix({ mutu: false }, n) < gruixos[0], 'la d’una sola banda sempre és la més fina');
  }
});

test('cap elecció mútua no passa per sobre d’una tercera persona', () => {
  const trepitgen = (l, gs) => gs.filter(g => g.mutu).filter(g => {
    const z = L.corba(l.pos[g.a], l.pos[g.b], l.capses[g.a].r, l.capses[g.b].r, { sentit: g.a < g.b ? 1 : -1, volta: g.volta, desp: g.desp });
    return l.pos.some((o, j) => j !== g.a && j !== g.b && L.lluny(z, o) < l.capses[j].r + 2);
  }).length;
  for (let k = 0; k < 4; k++) {
    /* Cada còpia de l'exemple té una col·locació diferent. */
    const s = creaExemple();
    s.alumnes.forEach(a => { a.nom += 'x'.repeat(k); });
    const R = totes(s);
    const gr = D.detectaGrups(R.tot);
    for (const l of [L.diana(R.tot, gr, mida), L.xarxa(R.tot, gr, mida)]) {
      const gs = L.esquiva(gomes(R, { ambit: 'tot', signe: 'pos' }), l);
      assert.equal(trepitgen(l, gs), 0);
      /* Les dues gomes d'una parella es dobleguen igual i cap no fa una volta exagerada. */
      for (const g of gs) {
        const germana = gs.find(x => x !== g && Math.min(x.a, x.b) === Math.min(g.a, g.b) && Math.max(x.a, x.b) === Math.max(g.a, g.b));
        if (germana) assert.equal(germana.volta, g.volta);
      }
      assert.ok(gs.filter(g => g.mutu && g.volta === 1).length > gs.filter(g => g.mutu).length * 0.5, 'la majoria, com sempre');
    }
  }
});
