/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Proposta d'equips a partir de les respostes, amb els criteris que recull Martínez-Olmo (2021, p. 26):
   1. cap rebuig dins d'un equip; 2. tothom amb algú que ha triat; 3. equips barrejats, que ampliïn
   els grups tancats en lloc de repetir-los; 4. al voltant de qui ningú no ha triat, gent amb bona acceptació.
   Si els dos primers no surten, la pantalla ho avisa. */
import { atzar } from './domini.js';

/* Un sol rebuig compta més que tota la resta junta, i una sola persona sense ningú que hagi triat,
   més que tot el que ve després. Així l'ordre dels criteris es compleix sempre. */
const REBUIG = 1e7;
const SOL = 1e4;
/* Repetir dues persones que ja anaven juntes en una proposta anterior resta una mica: menys que una elecció mútua. */
const REPETIT = 1.5;

/* Ningú no fa equip tot sol: per parelles, si són senars, hi ha un trio. */
export const maxEquips = (n) => Math.max(1, Math.floor(n / 2));
/* 26 persones de 4 en 4 fan set equips. */
export const quantsEquips = (n, mida) => Math.max(1, Math.min(Math.round(n / mida), maxEquips(n)));
/* Mides tan iguals com es pugui: set equips de 26 persones són cinc de 4 i dos de 3. */
export const mides = (n, quants) => Array.from({ length: quants }, (_, k) => Math.floor(n / quants) + (k < n % quants ? 1 : 0));

/* Barreja: millor parelles de grups diferents que un grup sencer. Un grup tancat pot anar junt, però amb algú de fora. */
export function barreja(grups, membres) {
  const colles = new Map();
  membres.forEach(i => { if (grups.de[i] >= 0) colles.set(grups.de[i], (colles.get(grups.de[i]) || 0) + 1); });
  let punts = 0;
  for (const [g, q] of colles) {
    const sencer = q === membres.length;
    if (q > 2) punts -= grups.grups[g].tancat ? (sencer ? 14 : 0) : (q - 2) * 5 + (sencer ? 4 : 0);
  }
  return punts;
}

/* junts[i][j]: quantes vegades han anat al mateix equip a les propostes que ja s'han vist. */
export function valoraEquip(res, grups, membres, junts = null) {
  const { pos, neg, persones } = res;
  let punts = 0;
  let rebuigs = 0;
  const sols = [];
  for (const i of membres) {
    let triats = 0;
    let mutus = 0;
    for (const j of membres) {
      if (i === j) continue;
      if (neg.m[i][j]) { rebuigs++; punts -= REBUIG; }
      if (pos.m[i][j]) { triats++; if (pos.mutu[i][j]) mutus++; }
      if (junts) punts -= REPETIT * junts[i][j];
    }
    if (triats) punts += Math.min(2, triats - 1) * 0.5 + (mutus ? 3 : 0);
    else if (persones[i].emeses) { sols.push(i); punts -= SOL; }
    /* Qui no ha triat ningú o no ha respost: que almenys algú de l'equip l'hagi triat. */
    else if (membres.some(j => j !== i && pos.m[j][i])) punts += 20;
  }
  punts += barreja(grups, membres);
  const ningu = membres.filter(i => !persones[i].rebudes);
  for (const i of ningu) if (membres.some(j => pos.m[i][j] && persones[j].rebudes > pos.mitjana)) punts += 4;
  if (ningu.length > 1) punts -= (ningu.length - 1) * 4;
  return { punts, rebuigs, sols };
}

export function valora(res, grups, equips, junts = null) {
  let punts = 0;
  let rebuigs = 0;
  let sols = [];
  const populars = [];
  for (const e of equips) {
    const v = valoraEquip(res, grups, e, junts);
    punts += v.punts;
    rebuigs += v.rebuigs;
    sols = sols.concat(v.sols);
    populars.push(e.filter(i => res.persones[i].altPos).length);
  }
  punts -= populars.reduce((s, x) => s + x * x, 0) * 2;
  return { punts, rebuigs, sols };
}

/* «vistes»: les propostes que el docent ja ha mirat. Els dos primers criteris manen igual, però entre les que
   els compleixen es busca la que ajunta gent diferent. */
export function proposa(res, grups, quants, llavor = 1, vistes = []) {
  const n = res.n;
  const talles = mides(n, quants);
  const junts = vistes.length ? Array.from({ length: n }, () => new Array(n).fill(0)) : null;
  vistes.flat().forEach(e => e.forEach(i => e.forEach(j => { if (i !== j) junts[i][j] = Math.min(3, junts[i][j] + 1); })));
  const rnd = atzar(llavor * 7919 + n);
  const un = (l) => l[Math.floor(rnd() * l.length)];
  let millor = null;
  let base = null;
  const barrejats = () => {
    const ordre = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [ordre[i], ordre[j]] = [ordre[j], ordre[i]];
    }
    let ini = 0;
    return talles.map(t => { const e = ordre.slice(ini, ini + t); ini += t; return e; });
  };
  /* La millor proposta fins ara, amb uns quants canvis a l'atzar per continuar buscant des d'allà. */
  const sacsejats = () => {
    const equips = millor.equips.map(e => [...e]);
    for (let c = 0; c < 4; c++) {
      const a = un(equips);
      const b = un(equips);
      const x = Math.floor(rnd() * a.length);
      const y = Math.floor(rnd() * b.length);
      if (a !== b) [a[x], b[y]] = [b[y], a[x]];
    }
    return equips;
  };
  /* Qui no té ningú que hagi triat passa al costat d'una persona que ha triat, al lloc d'algú altre. Si llavors
     és aquest qui es queda sol, també busca lloc, i així fins que tothom en té o s'ha provat prou. */
  const dirigits = () => {
    const equips = base.equips.map(e => [...e]);
    let i = un(base.v.sols);
    for (let c = 0; c < 8; c++) {
      const a = equips.find(e => e.includes(i));
      const triades = res.persones.map(p => p.i).filter(j => !a.includes(j) && res.pos.m[i][j] && !res.neg.m[i][j] && !res.neg.m[j][i]);
      if (!triades.length) break;
      const j = un(triades);
      const b = equips.find(e => e.includes(j));
      const surt = un(b.filter(x => x !== j));
      b[b.indexOf(surt)] = i;
      a[a.indexOf(i)] = surt;
      if (!res.persones[surt].emeses || a.some(x => res.pos.m[surt][x])) break;
      i = surt;
    }
    return equips;
  };
  /* Si queda algú sol o amb un rebuig, es busca més estona. Amb pocs equips molt grans, cada intent costa més i en calen menys. */
  const cost = talles.reduce((t, a, k) => talles.slice(k + 1).reduce((s, b) => s + a * b * (a * a + b * b), t), 0);
  const intents = () => Math.min(Math.max(60, 9e6 / cost), millor && (millor.v.sols.length || millor.v.rebuigs) ? Math.max(100, Math.round(9000 / n)) : 100);
  for (let k = 0; k < intents(); k++) {
    const dirigit = k >= 10 && k % 2 === 1 && base.v.sols.length > 0;
    const equips = k < 10 ? barrejats() : dirigit ? dirigits() : sacsejats();
    const pop = (e) => e.filter(i => res.persones[i].altPos).length;
    const punts = equips.map(e => valoraEquip(res, grups, e, junts).punts);
    let millora = true;
    for (let volta = 0; volta < 40 && millora; volta++) {
      millora = false;
      for (let a = 0; a < equips.length; a++) {
        for (let b = a + 1; b < equips.length; b++) {
          for (let x = 0; x < equips[a].length; x++) {
            for (let y = 0; y < equips[b].length; y++) {
              const abans = punts[a] + punts[b] - 2 * (pop(equips[a]) ** 2 + pop(equips[b]) ** 2);
              [equips[a][x], equips[b][y]] = [equips[b][y], equips[a][x]];
              const pa = valoraEquip(res, grups, equips[a], junts).punts;
              const pb = valoraEquip(res, grups, equips[b], junts).punts;
              if (pa + pb - 2 * (pop(equips[a]) ** 2 + pop(equips[b]) ** 2) > abans + 1e-9) {
                punts[a] = pa;
                punts[b] = pb;
                millora = true;
              } else {
                [equips[a][x], equips[b][y]] = [equips[b][y], equips[a][x]];
              }
            }
          }
        }
      }
    }
    const v = valora(res, grups, equips, junts);
    if (!millor || v.punts > millor.v.punts) millor = base = { v, equips };
    else if (dirigit && v.rebuigs <= base.v.rebuigs && v.sols.length <= base.v.sols.length) base = { v, equips };
  }
  return millor ? millor.equips.map(e => [...e].sort((a, b) => a - b)) : [];
}

/* ---------- les propostes que es van mirant ---------- */

/* { equips, altres, llavor }: la que es veu i les altres que s'han vist, de la més antiga a la més nova. Cap no es
   perd, tampoc els retocs: quan se'n deixa una, passa a «altres». */
const totes = ({ equips, altres }) => (equips ? [...altres, equips] : altres);
/* Dues propostes són la mateixa si ajunten la mateixa gent, encara que els equips surtin en un altre ordre. */
const firma = (equips) => equips.map(e => [...e].sort((a, b) => a - b).join('-')).sort().join('|');

/* En tornar a un nombre d'equips que ja s'havia mirat, hi ha l'última proposta tal com s'havia deixat. */
export function ambNombre(estat, quants, res, grups) {
  if (estat.equips?.length === quants) return estat;
  const vistes = totes(estat);
  const k = vistes.findLastIndex(e => e.length === quants);
  return { ...estat, equips: vistes[k] ?? proposa(res, grups, quants, 1), altres: vistes.filter((_, i) => i !== k) };
}

/* Una de nova que compleixi igual de bé els dos primers criteris. Si no en surt cap, es queda la que hi havia. En la
   resta pot ser una mica pitjor: la primera ja és de les millors, i per ajuntar gent diferent s'ha de cedir en alguna cosa. */
export function unaAltra(estat, res, grups) {
  const { equips } = estat;
  const llavor = estat.llavor + 1;
  const vistes = totes(estat).filter(e => e.length === equips.length);
  const nova = proposa(res, grups, equips.length, llavor, vistes);
  const [ara, seva] = [equips, nova].map(e => valora(res, grups, e));
  const pitjor = seva.rebuigs > ara.rebuigs || (seva.rebuigs === ara.rebuigs && seva.sols.length > ara.sols.length);
  return pitjor || vistes.some(e => firma(e) === firma(nova)) ? { ...estat, llavor } : { equips: nova, altres: totes(estat), llavor };
}

/* Fan roda: després de la primera torna a venir l'última. */
export const anterior = ({ equips, altres, llavor }) => ({ equips: altres.at(-1), altres: [equips, ...altres.slice(0, -1)], llavor });

/* Dues persones es canvien l'equip. */
export const intercanvia = (equips, x, y) => equips.map(e => e.map(i => (i === x ? y : i === y ? x : i)));
