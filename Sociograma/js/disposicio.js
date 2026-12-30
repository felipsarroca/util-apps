/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Col·locació automàtica dels alumnes al dibuix. Sense DOM i sempre igual amb les mateixes dades.

   La diana parteix del sociograma de Northway (1940): els més triats al centre
   i, fora del cercle, qui no ha rebut cap elecció. Per conservar els grups, cada persona
   es mou només dins del seu anell, com a «Target Netgrams» (Xue i altres, 2022). */
import { atzar, llavorDe } from './domini.js';

const LLETRA = 6.7;
const ALT_NOM = 15;

export const radi = (valor, max) => 14 + 9 * Math.sqrt(max ? valor / max : 0);

/* Als dibuixos s'hi posa l'etiqueta curta; els noms sencers són a la fitxa i a les taules. */
const etiqueta = (p) => p.curt ?? p.nom;
const ampleNom = (nom) => Math.max(18, nom.length * LLETRA + 4);

/* Amb molta gent o noms llargs, el llenç creix (i tot es veu més petit) perquè ningú no quedi damunt de ningú. */
export function espai(noms, W, H) {
  const ocupat = noms.reduce((t, n) => t + (ampleNom(n) + 26) * 62, 0);
  return Math.min(1.5, Math.max(1, Math.sqrt(ocupat / (W * H * 0.3))));
}

/* Capsa que ocupa cada persona: cercle i nom a sota. */
const capsa = (r, nom) => ({ r, w: Math.max(r, ampleNom(nom) / 2) + 4, h: r + ALT_NOM / 2 + 3, dy: ALT_NOM / 2 });

function gauss(rnd) {
  return Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
}

/* La línia a–b passa per sobre d'algú? «marge» és la distància mínima al quadrat. */
function trepitja(p, a, b, marge) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const ux = p.x - a.x;
  const uy = p.y - a.y;
  const l = dx * dx + dy * dy || 1;
  const creu = ux * dy - uy * dx;
  if (creu * creu > marge * l) return false;
  const t = ux * dx + uy * dy;
  if (t < 0) return ux * ux + uy * uy < marge;
  if (t > l) return (p.x - b.x) ** 2 + (p.y - b.y) ** 2 < marge;
  return true;
}

const gir = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const esCreuen = (a, b, c, d) => gir(a, b, c) * gir(a, b, d) < 0 && gir(c, d, a) * gir(c, d, b) < 0;

/* Refredament simulat: acosta qui es tria, reparteix l'espai i evita solapaments, creuaments
   i línies per sobre d'algú. «sep» és la distància còmoda entre veïns; «vetats», textos que no s'han de tapar. */
function recou({ pos, capses, enllacos, proposa, rnd, voltes = 340, escala = 150, sep = 90, vetats = [] }) {
  const n = pos.length;
  const febles = Array.from({ length: n }, () => []);
  const forts = Array.from({ length: n }, () => []);
  const totsForts = enllacos.filter(l => l.w >= 1);
  enllacos.forEach(l => {
    const on = l.w >= 1 ? forts : febles;
    on[l.a].push({ o: l.b, w: l.w });
    on[l.b].push({ o: l.a, w: l.w });
  });
  const e2 = escala * escala;
  const s2 = sep * sep;
  const marge = capses.map(c => (c.r + 5) ** 2);

  const energia = (i) => {
    const p = pos[i];
    const c = capses[i];
    let e = 0;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const q = pos[j];
      const d = capses[j];
      const dx = p.x - q.x;
      const dy = p.y - q.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < s2) e += 2.4 * (1 - d2 / s2) ** 2;
      const ox = c.w + d.w + 6 - Math.abs(dx);
      if (ox <= 0) continue;
      const oy = c.h + d.h + 4 - Math.abs(dy + c.dy - d.dy);
      if (oy > 0) e += 6 + Math.min(ox, 40) * Math.min(oy, 40) * 0.06;
    }
    for (const v of vetats) {
      if (Math.abs(p.x - v.x) < c.w + v.w && Math.abs(p.y + c.dy - v.y) < c.h + v.h) e += 3.5;
    }
    for (const l of febles[i]) {
      const q = pos[l.o];
      e += (l.w * ((p.x - q.x) ** 2 + (p.y - q.y) ** 2)) / e2;
    }
    for (const l of forts[i]) {
      const q = pos[l.o];
      e += (l.w * ((p.x - q.x) ** 2 + (p.y - q.y) ** 2)) / e2;
      for (let j = 0; j < n; j++) {
        if (j !== i && j !== l.o && trepitja(pos[j], p, q, marge[j])) e += 2.4;
      }
      for (const z of totsForts) {
        if (z.a !== i && z.b !== i && z.a !== l.o && z.b !== l.o && esCreuen(p, q, pos[z.a], pos[z.b])) e += 0.7;
      }
    }
    for (const l of totsForts) {
      if (l.a !== i && l.b !== i && trepitja(p, pos[l.a], pos[l.b], marge[i])) e += 2.4;
    }
    return e;
  };
  const accepta = (dif, t) => dif <= 0 || rnd() < Math.exp(-dif / (3.5 * t * t + 0.004));

  const total = voltes * n;
  for (let k = 0; k < total; k++) {
    const t = 1 - k / total;
    const i = Math.floor(rnd() * n);
    const nova = proposa(i, t);
    if (!nova) continue;
    const vella = pos[i];
    if (nova.canvi !== undefined) {
      const j = nova.canvi;
      const altra = pos[j];
      const abans = energia(i) + energia(j);
      pos[i] = nova.p;
      pos[j] = nova.q;
      if (!accepta(energia(i) + energia(j) - abans, t)) { pos[i] = vella; pos[j] = altra; }
      continue;
    }
    const abans = energia(i);
    pos[i] = nova;
    if (!accepta(energia(i) - abans, t)) pos[i] = vella;
  }
  let e = 0;
  for (let i = 0; i < n; i++) e += energia(i);
  return e;
}

/* Relacions que atrauen: les correspostes pesen molt més que les d'un sol sentit. */
function enllacosDe(matriu) {
  const surt = [];
  for (let a = 0; a < matriu.length; a++) {
    for (let b = a + 1; b < matriu.length; b++) {
      const x = matriu[a][b];
      const y = matriu[b][a];
      if (x && y) surt.push({ a, b, w: 1.3 });
      else if (x || y) surt.push({ a, b, w: 0.3 });
    }
  }
  return surt;
}

const llavorRes = (res, extra) => llavorDe(res.persones.map(p => `${p.nom}${p.rebudes}`).join() + extra);

/* Franges d'eleccions rebudes, de dins cap a fora. L'última és «cap». */
export function franges(max) {
  if (max < 1) return [];
  const quantes = Math.min(4, max);
  const f = [];
  let dalt = max;
  for (let k = quantes - 1; k >= 0; k--) {
    const baix = k === 0 ? 1 : Math.floor((max * k) / quantes) + 1;
    f.push({ de: baix, a: dalt });
    dalt = baix - 1;
  }
  return f;
}

export function diana(res, grups, { W, H, camp = 'rebudes' }) {
  const max = camp === 'rebudes' ? res.maxPos : res.maxNeg;
  const matriu = camp === 'rebudes' ? res.pos.m : res.neg.m;
  const P = res.persones;
  const n = P.length;
  const f = franges(max);
  const banda = P.map(p => (p[camp] === 0 ? -1 : f.findIndex(x => p[camp] >= x.de && p[camp] <= x.a)));
  const fora = banda.filter(b => b === -1).length;
  const cx = W / 2;
  const cy = H / 2;
  const marge = fora ? 64 : 14;
  const Rx = W / 2 - (fora > 6 ? 118 : fora ? 74 : 16);
  const Ry = H / 2 - (fora > 14 ? marge : 12);
  const capses = P.map(p => capsa(radi(p[camp], max), etiqueta(p)));

  /* Amplada de cada anell segons quanta gent hi va, amb un mínim perquè hi càpiga una persona o, si és buit, el rètol. */
  const quants = f.map((_, k) => banda.filter(b => b === k).length);
  const arees = quants.map((q, k) => q + (k ? 0.8 : 1.6));
  const totA = arees.reduce((a, b) => a + b, 0) || 1;
  let ac = 0;
  let prev = 0;
  let gruix = arees.map(a => { ac += a; const r = Math.sqrt(ac / totA); const g = r - prev; prev = r; return g; });
  const minims = quants.map((q, k) => Math.min((q ? 2 * Math.max(...capses.filter((_, i) => banda[i] === k).map(c => c.r)) + 12 : 26) / Ry, 0.98 / f.length));
  for (let v = 0; v < 8; v++) {
    const petits = gruix.map((g, k) => g <= minims[k]);
    const falta = gruix.reduce((s, g, k) => s + Math.max(0, minims[k] - g), 0);
    if (falta < 1e-6) break;
    const sobra = gruix.reduce((s, g, k) => s + (petits[k] ? 0 : g - minims[k]), 0) || 1;
    gruix = gruix.map((g, k) => (petits[k] ? minims[k] : g - (falta * (g - minims[k])) / sobra));
  }
  const rho = [];
  gruix.reduce((s, g) => { rho.push(s + g); return s + g; }, 0);

  const limits = (b, r) => {
    const pad = (r + 3) / Ry;
    const dins = b === 0 ? 0 : rho[b - 1] + pad;
    const fi = rho[b] - pad;
    return fi > dins ? [dins, fi] : [(dins + fi) / 2, (dins + fi) / 2 + 0.001];
  };
  const punt = (th, ro) => ({ x: cx + ro * Rx * Math.cos(th), y: cy + ro * Ry * Math.sin(th), th, ro });
  const foraOk = (x, y, c) => {
    const ex = (Math.abs(x - cx) - 2) / Rx;
    const ey = (Math.abs(y - cy) - 2) / Ry;
    if (x < c.w + 2 || x > W - c.w - 2 || y < c.r + 4 || y > H - c.r - ALT_NOM - 4) return false;
    return Math.hypot(ex, ey) >= 1 + (c.r + 8) / Math.min(Rx, Ry);
  };

  const enllacos = enllacosDe(matriu);
  const vetats = f.map((_, k) => ({ x: cx, y: cy - rho[k] * Ry + 12, w: 42, h: 9 }));
  let millor = null;
  for (let intent = 0; intent < 3; intent++) {
    const rnd = atzar(llavorRes(res, `${camp}${intent}`));
    /* Inici per sectors: cada grup en un angle, en ordre que varia a cada intent. */
    const ordreGrups = [...grups.grups.map(g => g.g), -1].sort(() => rnd() - 0.5);
    const ordre = P.map(p => p.i).sort((a, b) => ordreGrups.indexOf(grups.de[a]) - ordreGrups.indexOf(grups.de[b]) || a - b);
    const pos = new Array(n);
    ordre.forEach((i, k) => {
      const th = (2 * Math.PI * k) / n;
      if (banda[i] >= 0) {
        const [a, b] = limits(banda[i], capses[i].r);
        pos[i] = punt(th, a + rnd() * (b - a));
        return;
      }
      let q = null;
      for (let v = 0; v < 400 && !q; v++) {
        const x = rnd() * W;
        const y = rnd() * H;
        if (foraOk(x, y, capses[i])) q = { x, y };
      }
      pos[i] = q || { x: capses[i].w + 4, y: H - 30 };
    });
    const e = recou({
      pos, capses, enllacos, rnd, vetats,
      sep: Math.min(170, 0.86 * Math.sqrt((2.2 * Rx * Ry) / Math.max(1, n))), escala: 190,
      proposa: (i, t) => {
        const b = banda[i];
        if (b < 0) {
          const x = pos[i].x + gauss(rnd) * W * 0.4 * (t * t + 0.02);
          const y = pos[i].y + gauss(rnd) * H * 0.4 * (t * t + 0.02);
          return foraOk(x, y, capses[i]) ? { x, y } : null;
        }
        if (rnd() < 0.25) {
          const j = Math.floor(rnd() * n);
          if (j !== i && banda[j] === b) return { canvi: j, p: pos[j], q: pos[i] };
        }
        const [a, z] = limits(b, capses[i].r);
        const ro = Math.min(z, Math.max(a, pos[i].ro + gauss(rnd) * (z - a) * 0.5));
        return punt(pos[i].th + gauss(rnd) * (1.6 * t * t + 0.05), ro);
      }
    });
    if (!millor || e < millor.e) millor = { e, pos: pos.map(p => ({ x: p.x, y: p.y })) };
  }
  return {
    vista: 'diana', W, H, cx, cy, pos: millor ? millor.pos : [], capses,
    anells: f.map((x, k) => ({ ...x, rx: rho[k] * Rx, ry: rho[k] * Ry, quants: quants[k] }))
  };
}

/* Una línia va de vora a vora de dos cercles, una mica corbada. La normal es calcula sempre en el mateix sentit
   (de l'índex petit al gran) perquè les dues gomes d'una parella vagin de costat. «volta» multiplica la corba. */
const panxa = (d) => Math.min(34, d * 0.09);
export function corba(p, q, rp, rq, { sentit = 1, volta = 1, desp = 0 } = {}) {
  const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
  const nx = ((p.y - q.y) / d) * sentit;
  const ny = ((q.x - p.x) / d) * sentit;
  const k = (panxa(d) * volta + desp) * 1.5;
  const c = { x: (p.x + q.x) / 2 + nx * k, y: (p.y + q.y) / 2 + ny * k };
  const vora = (o, r) => {
    const l = Math.hypot(c.x - o.x, c.y - o.y) || 1;
    return { x: o.x + ((c.x - o.x) / l) * r + nx * desp * 0.8, y: o.y + ((c.y - o.y) / l) * r + ny * desp * 0.8 };
  };
  return { ini: vora(p, rp), c, fi: vora(q, rq) };
}

/* Distància mínima d'un punt a una corba. */
export function lluny({ ini, c, fi }, o) {
  const passos = Math.max(8, Math.ceil(Math.hypot(fi.x - ini.x, fi.y - ini.y) / 9));
  let min = Infinity;
  for (let k = 0; k <= passos; k++) {
    const t = k / passos;
    const u = 1 - t;
    const x = u * u * ini.x + 2 * t * u * c.x + t * t * fi.x - o.x;
    const y = u * u * ini.y + 2 * t * u * c.y + t * t * fi.y - o.y;
    min = Math.min(min, x * x + y * y);
  }
  return Math.sqrt(min);
}

/* Una línia que passa per sobre d'una tercera persona fa llegir una relació que no hi és. Per a cada parella
   es tria la corba més semblant a la de sempre que no trepitgi ningú ni surti del dibuix. */
export function esquiva(gomes, { pos, capses, W, H }) {
  const parelles = new Map();
  for (const g of gomes) {
    const k = Math.min(g.a, g.b) * pos.length + Math.max(g.a, g.b);
    if (parelles.has(k)) parelles.get(k).push(g);
    else parelles.set(k, [g]);
  }
  for (const l of parelles.values()) {
    const { a, b } = l[0];
    const d = Math.hypot(pos[a].x - pos[b].x, pos[a].y - pos[b].y);
    const base = panxa(d) || 1;
    const cost = (volta) => {
      let e = 0;
      for (const g of l) {
        const z = corba(pos[g.a], pos[g.b], capses[g.a].r, capses[g.b].r, { sentit: g.a < g.b ? 1 : -1, volta, desp: g.desp });
        const mx = (z.ini.x + 2 * z.c.x + z.fi.x) / 4;
        const my = (z.ini.y + 2 * z.c.y + z.fi.y) / 4;
        if (mx < 5 || my < 5 || mx > W - 5 || my > H - 5) e += 60;
        for (let j = 0; j < pos.length; j++) {
          if (j === g.a || j === g.b) continue;
          const falta = capses[j].r + 9 - lluny(z, pos[j]);
          if (falta > 0) e += falta > 5 ? 100 : falta;
        }
      }
      return e;
    };
    let millor = { volta: 1, e: cost(1) };
    const max = Math.min(120, 16 + d * 0.36);
    for (let x = -max; millor.e && x <= max; x += 5) {
      const e = cost(x / base) + 0.2 * Math.abs(x - base);
      if (e < millor.e) millor = { volta: x / base, e };
    }
    l.forEach(g => { g.volta = millor.volta; });
  }
  return gomes;
}

function embolcall(punts) {
  const p = [...punts].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const mig = (l) => {
    const s = [];
    for (const q of l) {
      while (s.length > 1 && gir(s[s.length - 2], s[s.length - 1], q) <= 0) s.pop();
      s.push(q);
    }
    s.pop();
    return s;
  };
  return [...mig(p), ...mig([...p].reverse())];
}

export function xarxa(res, grups, { W, H }) {
  const P = res.persones;
  const n = P.length;
  /* Hi ha lloc per al cercle d'eleccions i per al de rebuigs: en canviar de l'un a l'altre ningú no es mou. */
  const capses = P.map(p => capsa(Math.max(radi(p.rebudes, res.maxPos), res.hiHaNeg ? radi(p.rebuigs, res.maxNeg) : 0), etiqueta(p)));
  const conjunts = [
    ...grups.grups.map(g => ({ g: g.g, membres: g.membres })),
    ...P.filter(p => grups.de[p.i] < 0).map(p => ({ g: -1, membres: [p.i] }))
  ];
  const de = new Array(n);
  conjunts.forEach((c, k) => c.membres.forEach(i => { de[i] = k; }));
  const pes = conjunts.map(c => (c.membres.length === 1 ? 0.75 : c.membres.length + 0.9));
  const totPes = pes.reduce((a, b) => a + b, 0) || 1;
  const s = Math.sqrt((W * H * 0.6) / (Math.PI * totPes));
  const R = pes.map(x => Math.min(s * Math.sqrt(x), H / 2 - 10));

  const m = res.pos.m;
  const unio = conjunts.map((a, x) => conjunts.map((b, y) => {
    if (x === y) return 0;
    let w = 0;
    for (const i of a.membres) for (const j of b.membres) w += (m[i][j] ? 1 : 0) + (m[j][i] ? 1 : 0) + (m[i][j] && m[j][i] ? 2 : 0);
    return w;
  }));

  let millorC = null;
  for (let intent = 0; intent < 6; intent++) {
    const rnd = atzar(llavorRes(res, `grups${intent}`));
    const c = conjunts.map((_, k) => ({ x: R[k] + rnd() * Math.max(1, W - 2 * R[k]), y: R[k] + rnd() * Math.max(1, H - 2 * R[k]) }));
    const cost = (k) => {
      let e = 0.6 * (((c[k].x - W / 2) / W) ** 2 + ((c[k].y - H / 2) / H) ** 2) * R[k] * 0.05;
      for (let j = 0; j < c.length; j++) {
        if (j === k) continue;
        const d = Math.hypot(c[k].x - c[j].x, c[k].y - c[j].y);
        const xoc = R[k] + R[j] + 8 - d;
        if (xoc > 0) e += xoc * 0.35;
        e += (unio[k][j] * d) / 900;
      }
      return e;
    };
    const voltes = 700 * c.length;
    for (let v = 0; v < voltes; v++) {
      const t = 1 - v / voltes;
      const k = Math.floor(rnd() * c.length);
      const vell = c[k];
      const abans = cost(k);
      c[k] = {
        x: Math.min(W - R[k] - 3, Math.max(R[k] + 3, vell.x + gauss(rnd) * W * 0.35 * (t * t + 0.01))),
        y: Math.min(H - R[k] - 3, Math.max(R[k] + 3, vell.y + gauss(rnd) * H * 0.35 * (t * t + 0.01)))
      };
      const dif = cost(k) - abans;
      if (dif > 0 && rnd() > Math.exp(-dif / (6 * t * t + 0.01))) c[k] = vell;
    }
    const e = c.reduce((a, _, k) => a + cost(k), 0);
    if (!millorC || e < millorC.e) millorC = { e, c };
  }
  const centres = millorC ? millorC.c : [];

  const rnd = atzar(llavorRes(res, 'dins'));
  const dinsDisc = (i, x, y) => {
    const k = de[i];
    const c = centres[k];
    const lim = Math.max(0, R[k] - capses[i].r - 12);
    let dx = x - c.x;
    let dy = y + ALT_NOM / 2 - c.y;
    const d = Math.hypot(dx, dy);
    if (d > lim) { dx *= lim / (d || 1); dy *= lim / (d || 1); }
    return {
      x: Math.min(W - capses[i].w, Math.max(capses[i].w, c.x + dx)),
      y: Math.min(H - capses[i].r - ALT_NOM - 4, Math.max(capses[i].r + 4, c.y + dy - ALT_NOM / 2))
    };
  };
  const pos = P.map(p => {
    const k = de[p.i];
    const a = rnd() * 2 * Math.PI;
    return dinsDisc(p.i, centres[k].x + Math.cos(a) * R[k] * 0.6, centres[k].y + Math.sin(a) * R[k] * 0.6);
  });
  if (n) {
    recou({
      pos, capses, enllacos: enllacosDe(m), rnd, voltes: 460, escala: 200, sep: 1.75 * s,
      proposa: (i, t) => {
        const q = P[Math.floor(rnd() * n)].i;
        if (rnd() < 0.2 && q !== i && de[q] === de[i]) return { canvi: q, p: dinsDisc(i, pos[q].x, pos[q].y), q: dinsDisc(q, pos[i].x, pos[i].y) };
        const k = R[de[i]];
        return dinsDisc(i, pos[i].x + gauss(rnd) * k * (0.9 * t * t + 0.05), pos[i].y + gauss(rnd) * k * (0.9 * t * t + 0.05));
      }
    });
  }
  const taques = grups.grups.map(g => {
    const punts = g.membres.flatMap(i => {
      const c = capses[i];
      const p = pos[i];
      const llista = [];
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6;
        llista.push({ x: p.x + Math.cos(a) * c.r, y: p.y + Math.sin(a) * c.r });
      }
      llista.push({ x: p.x - c.w + 8, y: p.y + c.r + ALT_NOM }, { x: p.x + c.w - 8, y: p.y + c.r + ALT_NOM });
      return llista;
    });
    return { g: g.g, tancat: g.tancat, membres: g.membres, punts: embolcall(punts) };
  });
  return { vista: 'grups', W, H, pos, capses, taques };
}

/* Mapa de dues mesures en caselles, amb les mateixes franges que la diana. Cadascú és dins de la
   casella que li toca, i les files i columnes s'eixamplen segons la gent que hi va. */
export function mapa(res, valors, { W, H, comunes = false }) {
  const P = res.persones;
  const mx = Math.max(1, ...valors.map(v => v.x));
  const my = Math.max(1, ...valors.map(v => v.y));
  const bandes = (max) => [{ de: 0, a: 0 }, ...franges(max).reverse()];
  const bx = bandes(comunes ? Math.max(mx, my) : mx);
  const by = bandes(comunes ? Math.max(mx, my) : my);
  const quina = (b, v) => b.findIndex(x => v >= x.de && v <= x.a);
  const capses = P.map(p => capsa(12, etiqueta(p)));
  const caixa = { x0: 74, y0: 30, x1: W - 14, y1: H - 50 };
  const A = caixa.x1 - caixa.x0;
  const B = caixa.y1 - caixa.y0;

  const cel = bx.map(() => by.map(() => []));
  P.forEach(p => cel[quina(bx, valors[p.i].x)][quina(by, valors[p.i].y)].push(p.i));
  cel.flat().forEach(l => l.sort((a, b) => valors[b].y - valors[a].y || valors[a].x - valors[b].x || a - b));
  const ample = (l) => Math.max(0, ...l.map(i => 2 * capses[i].w));
  const alt = 2 * (12 + ALT_NOM / 2 + 3) + 3;
  const minX = Math.min(64, A / bx.length);

  /* Quantes files demana cada casella amb una amplada donada. */
  const demana = (xs) => by.map((_, y) => Math.max(1, ...bx.map((__, x) => {
    const l = cel[x][y];
    return l.length ? Math.ceil(l.length / Math.max(1, Math.floor((xs[x] - 10) / ample(l)))) : 1;
  })));
  const pesos = bx.map((_, x) => 1 + Math.max(...cel[x].map(l => l.length)) * 0.35);
  const reparteix = () => {
    const t = pesos.reduce((a, b) => a + b, 0);
    const lliure = A - minX * bx.length;
    return pesos.map(p => minX + (lliure * p) / t);
  };
  let millor = null;
  for (let v = 0; v < 60; v++) {
    const xs = reparteix();
    const f = demana(xs);
    const total = f.reduce((a, b) => a + b, 0);
    if (!millor || total < millor.total) millor = { xs, f, total };
    /* La casella més plena guanya amplada. */
    let pitjor = 0;
    let quants = 0;
    bx.forEach((_, x) => by.forEach((__, y) => {
      const l = cel[x][y];
      const files = l.length ? Math.ceil(l.length / Math.max(1, Math.floor((xs[x] - 10) / ample(l)))) : 0;
      if (files > quants) { quants = files; pitjor = x; }
    }));
    if (quants < 2) break;
    pesos[pitjor] *= 1.08;
  }
  const minY = Math.min(alt + 8, B / by.length);
  const cal = millor.f.map(f => Math.max(minY, f * alt + 10));
  const suma = cal.reduce((a, b) => a + b, 0);
  const ys = suma > B ? cal.map(c => (c * B) / suma) : cal.map(c => c + (B - suma) / by.length);

  let x = caixa.x0;
  const cols = bx.map((b, k) => { const c = { ...b, x0: x, x1: x + millor.xs[k] }; x = c.x1; return c; });
  let y = caixa.y1;
  const files = by.map((b, k) => { const f = { ...b, y0: y - ys[k], y1: y }; y = f.y0; return f; });
  const pos = new Array(P.length);
  cols.forEach((c, cx) => files.forEach((f, fy) => {
    const l = cel[cx][fy];
    if (!l.length) return;
    const w = ample(l);
    const caben = Math.max(1, Math.floor((c.x1 - c.x0 - 10) / w));
    const calen = Math.ceil(l.length / caben);
    const pasY = Math.min(alt + 10, (f.y1 - f.y0 - 4) / calen);
    /* Files equilibrades: cinc persones, tres i dues. */
    const perFila = Math.ceil(l.length / calen);
    const pasX = Math.min(w + 14, (c.x1 - c.x0 - 6) / perFila);
    l.forEach((i, k) => {
      const r = Math.floor(k / perFila);
      const enFila = Math.min(perFila, l.length - r * perFila);
      pos[i] = {
        x: (c.x0 + c.x1) / 2 + ((k % perFila) - (enFila - 1) / 2) * pasX,
        y: (f.y0 + f.y1) / 2 + (r - (calen - 1) / 2) * pasY - ALT_NOM / 2
      };
    });
  }));
  return { vista: 'mapa', W, H, pos, capses, caixa, cols, files };
}
