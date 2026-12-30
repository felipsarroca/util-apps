/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* On seu cadascú. Per ordre, com als equips: 1. cap rebuig a la mateixa taula; 2. cap rebuig entre veïns;
   3. tothom amb algú a prop que ha triat; 4. bona companyia i, a les taules grans, grups barrejats.
   Són veïns els de davant, els del darrere i els de l'altra banda del passadís. */
import { atzar } from './domini.js';
import { barreja, mides } from './equips.js';

/* Cada criteri pesa més que tots els de sota junts. */
const REBUIG = 1e9;
const VEI = 1e6;
const SOL = 1e4;
const REPETIT = 1.5;

/* Un lloc i els passadissos, en les mateixes unitats que el dibuix. */
export const LLOC = { w: 104, h: 62 };
const PAS = { x: 40, y: 46 };
export const MIDES = [1, 2, 3, 4, 5, 6];

/* Fins a tres persones, taules en filera; de quatre en amunt, illes de dues columnes on tothom veu la pissarra de costat.
   Cap no passa de la mida que s'ha triat: si són senars i seuen de dos en dos, algú té la taula per a ell sol. */
const taules = (n, mida) => mides(n, Math.ceil(n / mida)).reverse();
export const maxColumnes = (n, mida) => Math.min(taules(n, mida).length, Math.max(2, Math.floor(10 / (mida > 3 ? 2 : mida))));

export function disposicio(n, mida, columnes) {
  const talles = taules(n, mida);
  const cols = Math.max(1, Math.min(columnes, talles.length));
  const files = Math.ceil(talles.length / cols);
  const peces = talles.map((k, t) => {
    const fila = Math.floor(t / cols);
    /* Si a l'última fila no n'hi ha prou, queden al mig. */
    const buits = cols - Math.min(cols, talles.length - fila * cols);
    return { k, fila, col: (t % cols) + Math.floor(buits / 2), w: (mida > 3 ? Math.min(2, k) : k) * LLOC.w, h: (mida > 3 ? Math.ceil(k / 2) : 1) * LLOC.h };
  });
  const maxim = (quants, camp, mesura) => Array.from({ length: quants }, (_, q) => Math.max(0, ...peces.filter(p => p[camp] === q).map(p => p[mesura])));
  const inicis = (l, pas) => l.reduce((r, x) => [...r, r.at(-1) + x + pas], [0]);
  const [amples, alts] = [maxim(cols, 'col', 'w'), maxim(files, 'fila', 'h')];
  const [xs, ys] = [inicis(amples, PAS.x), inicis(alts, PAS.y)];
  const llocs = [];
  const dibuix = peces.map((p, taula) => {
    const x = xs[p.col] + (amples[p.col] - p.w) / 2;
    const y = ys[p.fila];
    for (let i = 0; i < p.k; i++) {
      const sol = mida > 3 && i === p.k - 1 && p.k % 2 === 1;
      llocs.push(mida > 3
        ? { taula, x: x + (sol ? (p.w - LLOC.w) / 2 : (i % 2) * LLOC.w), y: y + Math.floor(i / 2) * LLOC.h, cadira: sol ? 'baix' : i % 2 ? 'dreta' : 'esquerra' }
        : { taula, x: x + i * LLOC.w, y, cadira: 'baix' });
    }
    return { x, y, w: p.w, h: p.h, senar: mida > 3 && p.k % 2 === 1 };
  });
  return { mida, cols, llocs, taules: dibuix, w: xs.at(-1) - PAS.x, h: ys.at(-1) - PAS.y };
}

/* Les columnes que fan el plànol més gran en l'espai que hi ha. */
export function columnesPer(n, mida, ample, alt) {
  const escala = (c) => { const d = disposicio(n, mida, c); return Math.min(ample / d.w, alt / d.h); };
  return Array.from({ length: maxColumnes(n, mida) }, (_, k) => k + 1).reduce((a, b) => (escala(b) > escala(a) + 1e-9 ? b : a));
}

/* De cada lloc, qui hi ha a la mateixa taula i qui hi ha a prop. */
export function veinatge(d) {
  return d.llocs.map((a, i) => {
    const taula = [];
    const prop = [];
    d.llocs.forEach((b, j) => {
      if (i === j) return;
      const [dx, dy] = [Math.abs(a.x - b.x), Math.abs(a.y - b.y)];
      if (a.taula === b.taula) taula.push(j);
      else if ((dy < LLOC.h * 0.6 && dx < LLOC.w + PAS.x + 5) || (dx < LLOC.w * 0.6 && dy < LLOC.h + PAS.y + 5)) prop.push(j);
    });
    return { taula, prop };
  });
}

/* «llista»: qui seu a cada lloc. Els rebuigs surten per parelles; «sols» són els que no tenen a prop ningú que hagin triat. */
export function repassa(res, veins, llista) {
  const { pos, neg, persones } = res;
  const parelles = (camp) => veins.flatMap((v, a) => v[camp].filter(b => b > a && (neg.m[llista[a]][llista[b]] || neg.m[llista[b]][llista[a]])).map(b => [llista[a], llista[b]]));
  return {
    rebuigs: parelles('taula'), veins: parelles('prop'),
    sols: veins.flatMap(({ taula, prop }, a) => (persones[llista[a]].emeses && ![...taula, ...prop].some(b => pos.m[llista[a]][llista[b]]) ? [llista[a]] : []))
  };
}

/* «fixos»: Map de persona a lloc. «vistes»: propostes que el docent ja ha mirat, per ajuntar gent diferent. */
export function proposaSeients(res, grups, d, { llavor = 1, fixos = new Map(), vistes = [] } = {}) {
  const { n, pos, neg, persones } = res;
  const veins = veinatge(d);
  const taulaDe = d.llocs.map(l => l.taula);
  const membres = d.taules.map((_, t) => taulaDe.flatMap((x, s) => (x === t ? [s] : [])));
  const rnd = atzar(llavor * 7919 + n * 31 + d.mida);
  const junts = Array.from({ length: n }, () => new Float64Array(n));
  for (const l of vistes) veins.forEach((v, a) => { for (const b of v.taula.length ? v.taula : v.prop) junts[l[a]][l[b]] = Math.min(3, junts[l[a]][l[b]] + 1); });

  const qui = new Array(n);
  const persona = (s) => {
    const i = qui[s];
    const { taula, prop } = veins[s];
    let punts = 0;
    let triats = 0;
    let mutus = 0;
    let aProp = 0;
    let acollit = false;
    let amics = false;
    for (const z of taula) {
      const j = qui[z];
      if (neg.m[i][j]) punts -= REBUIG;
      if (pos.m[i][j]) { triats++; if (pos.mutu[i][j]) mutus++; if (persones[j].rebudes > pos.mitjana) acollit = true; }
      if (pos.m[j][i]) amics = true;
      if (!persones[i].rebudes && !persones[j].rebudes) punts -= 2;
      punts -= REPETIT * junts[i][j];
    }
    for (const z of prop) {
      const j = qui[z];
      if (neg.m[i][j]) punts -= VEI;
      if (pos.m[i][j]) aProp++;
      if (pos.m[j][i]) amics = true;
      if (!taula.length) punts -= REPETIT * junts[i][j];
    }
    if (triats || aProp) punts += (triats ? 4 + Math.min(2, triats - 1) * 0.5 : 0) + (mutus ? 3 : 0) + Math.min(2, aProp) * 1.5 + (acollit && !persones[i].rebudes ? 4 : 0);
    else if (persones[i].emeses) punts -= SOL;
    /* Qui no ha triat ningú o no ha respost: que almenys algú de prop l'hagi triat. */
    else if (amics) punts += 20;
    return punts;
  };
  const colla = (t) => {
    if (membres[t].length < 3) return 0;
    const gent = membres[t].map(s => qui[s]);
    return barreja(grups, gent) - 2 * gent.filter(i => persones[i].altPos).length ** 2;
  };

  const lliures = d.llocs.map((_, s) => s);
  const posats = [...fixos].filter(([i, s]) => i < n && s < n);
  posats.forEach(([, s]) => lliures.splice(lliures.indexOf(s), 1));
  const gent = persones.map(p => p.i).filter(i => !posats.some(([x]) => x === i));
  const barreja0 = () => {
    for (let k = gent.length - 1; k > 0; k--) { const z = Math.floor(rnd() * (k + 1)); [gent[k], gent[z]] = [gent[z], gent[k]]; }
    posats.forEach(([i, s]) => { qui[s] = i; });
    lliures.forEach((s, k) => { qui[s] = gent[k]; });
  };

  /* En canviar dues persones només es torna a mirar qui les té a prop. */
  const afecta = new Map();
  const tocats = (a, b) => {
    const clau = a * n + b;
    if (!afecta.has(clau)) afecta.set(clau, [...new Set([a, b, ...veins[a].taula, ...veins[a].prop, ...veins[b].taula, ...veins[b].prop])]);
    return afecta.get(clau);
  };
  const [valor, valorT] = [new Float64Array(n), new Float64Array(d.taules.length)];
  const mesura = () => { for (let s = 0; s < n; s++) valor[s] = persona(s); for (let t = 0; t < valorT.length; t++) valorT[t] = colla(t); };
  const total = () => valor.reduce((t, x) => t + x, 0) + valorT.reduce((t, x) => t + x, 0);
  const canvia = (a, b) => { const x = qui[a]; qui[a] = qui[b]; qui[b] = x; };
  const puja = () => {
    for (let volta = 0, millora = true; volta < 60 && millora; volta++) {
      millora = false;
      for (let x = 0; x < lliures.length; x++) {
        for (let y = x + 1; y < lliures.length; y++) {
          const [a, b] = [lliures[x], lliures[y]];
          const [ta, tb] = [taulaDe[a], taulaDe[b]];
          const llocs = tocats(a, b);
          let abans = valorT[ta] + (tb === ta ? 0 : valorT[tb]);
          for (const s of llocs) abans += valor[s];
          canvia(a, b);
          const [na, nb] = [colla(ta), colla(tb)];
          let ara = na + (tb === ta ? 0 : nb);
          const nous = llocs.map(persona);
          for (const v of nous) ara += v;
          if (ara > abans + 1e-6) {
            llocs.forEach((s, k) => { valor[s] = nous[k]; });
            valorT[ta] = na;
            valorT[tb] = nb;
            millora = true;
          } else canvia(a, b);
        }
      }
    }
  };

  /* Es busca des de la millor trobada, sacsejant-la una mica. Si hi queda algun rebuig o algú sol, es busca més estona i
     es continua des de qualsevol altra que no en tingui més: així se surt dels racons d'on no es pot millorar. */
  let millor = null;
  let base = null;
  const greu = (punts) => Math.round(-punts / SOL);
  const intents = Math.max(20, Math.min(120, Math.round(40000 / (n * n))));
  const unLliure = () => lliures[Math.floor(rnd() * lliures.length)];
  for (let k = 0; k < intents * (millor && greu(millor.punts) > 0 ? 6 : 1); k++) {
    if (k < 4 || lliures.length < 4) barreja0();
    else {
      base.qui.forEach((i, s) => { qui[s] = i; });
      /* Qui no té a prop ningú que hagi triat passa al costat d'una persona que ha triat. */
      const sols = k % 4 ? repassa(res, veins, qui).sols : [];
      const sol = sols[Math.floor(rnd() * sols.length)];
      const s = sol === undefined ? -1 : qui.indexOf(sol);
      const triats = persones.map(p => p.i).filter(j => sol !== undefined && pos.m[sol][j]);
      const prop = triats.length ? veins[qui.indexOf(triats[Math.floor(rnd() * triats.length)])] : null;
      const lloc = prop && [...prop.taula, ...prop.prop].filter(x => lliures.includes(x));
      if (lloc?.length && lliures.includes(s)) canvia(s, lloc[Math.floor(rnd() * lloc.length)]);
      for (let c = 0; c < (lloc?.length ? 1 : 3 + (k % 3)); c++) canvia(unLliure(), unLliure());
    }
    mesura();
    puja();
    const punts = total();
    if (!millor || punts > millor.punts + 1e-6) millor = base = { punts, qui: [...qui] };
    else if (greu(millor.punts) > 0 && greu(punts) <= greu(base.punts)) base = { punts, qui: [...qui] };
  }
  return millor.qui;
}

/* ---------- les propostes que es van mirant ---------- */

/* { ara, altres, llavor }, com als equips: cap no es perd. Cada una és { mida, cols, llista, fixos, tocat }: «llista»
   diu qui seu a cada lloc, i «tocat», que el docent hi ha fet algun canvi. */
const plano = (res, p) => disposicio(res.n, p.mida, p.cols);
const firma = (res, p) => {
  const d = plano(res, p);
  if (p.mida === 1) return p.llista.join('-');
  return d.taules.map((_, t) => p.llista.filter((_, s) => d.llocs[s].taula === t).sort((a, b) => a - b).join('-')).sort().join('|');
};

/* En canviar les taules, qui té el lloc fixat va al més semblant: qui era a primera fila hi continua sent. */
function trasllada(res, de, a) {
  const [vell, nou] = [plano(res, de), plano(res, a)];
  const centre = (d, l) => [(l.x + LLOC.w / 2) / d.w, (l.y + LLOC.h / 2) / d.h];
  const lliures = new Set(nou.llocs.map((_, s) => s));
  return new Map(de.fixos.map(i => {
    const [x, y] = centre(vell, vell.llocs[de.llista.indexOf(i)]);
    const lluny = (s) => { const [u, w] = centre(nou, nou.llocs[s]); return (u - x) ** 2 + 2 * (w - y) ** 2; };
    const s = [...lliures].reduce((p, q) => (lluny(q) < lluny(p) ? q : p));
    lliures.delete(s);
    return [i, s];
  }));
}
const nova = (res, grups, de, { mida, cols }, opcions = {}) => {
  const p = { mida, cols, fixos: de?.fixos ?? [], tocat: false };
  const fixos = de ? trasllada(res, de, p) : new Map();
  return { ...p, llista: proposaSeients(res, grups, plano(res, p), { fixos, ...opcions }) };
};

/* «columnes»: les que hi caben més bé. En tornar a una mida que ja s'havia mirat, hi ha l'última tal com s'havia deixat. */
export function ambMida(estat, mida, res, grups, columnes) {
  if (estat.ara?.mida === mida) return estat;
  const vistes = estat.ara ? [...estat.altres, estat.ara] : estat.altres;
  const k = vistes.findLastIndex(p => p.mida === mida);
  return { ...estat, ara: vistes[k] ?? nova(res, grups, estat.ara, { mida, cols: columnes }), altres: vistes.filter((_, i) => i !== k) };
}

/* Si el docent ja hi ha tocat, les taules es queden com són i només es mouen; si no, es torna a buscar la millor. */
export function ambColumnes(estat, cols, res, grups) {
  const { ara } = estat;
  return { ...estat, ara: ara.tocat ? { ...ara, cols } : nova(res, grups, ara, { mida: ara.mida, cols }, { llavor: estat.llavor }) };
}

/* Una de diferent que compleixi igual de bé els tres primers criteris. Si no en surt cap, es queda la que hi havia.
   Si els compleix millor, val encara que a cada taula hi hagi la mateixa gent. */
export function unsAltresSeients(estat, res, grups) {
  const { ara } = estat;
  const llavor = estat.llavor + 1;
  const vistes = [...estat.altres, ara].filter(p => p.mida === ara.mida);
  const p = nova(res, grups, ara, ara, { llavor, vistes: vistes.map(x => x.llista) });
  const veins = veinatge(plano(res, ara));
  const nota = (x) => { const r = repassa(res, veins, x.llista); return [r.rebuigs.length, r.veins.length, r.sols.length]; };
  const [a, b] = [nota(ara), nota(p)];
  const k = a.findIndex((x, q) => x !== b[q]);
  const serveix = k >= 0 ? b[k] < a[k] : !vistes.some(x => firma(res, x) === firma(res, p));
  return serveix ? { ara: p, altres: [...estat.altres, ara], llavor } : { ...estat, llavor };
}

export const anteriorsSeients = ({ ara, altres, llavor }) => ({ ara: altres.at(-1), altres: [ara, ...altres.slice(0, -1)], llavor });

/* Dues persones es canvien el lloc. Si una el tenia fixat, continua fixada on va. */
export const canviaLlocs = (p, x, y) => ({ ...p, tocat: true, llista: p.llista.map(i => (i === x ? y : i === y ? x : i)) });
export const fixa = (p, i) => ({ ...p, fixos: p.fixos.includes(i) ? p.fixos.filter(x => x !== i) : [...p.fixos, i] });
