/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* On és cadascú a cada moment del vídeo. Tot surt de les funcions de l'app i d'una classe inventada: la diana, els
   grups, el mapa, els equips i els seients són els mateixos que donaria l'app amb aquestes respostes. */
import { calcula, detectaGrups } from '../js/domini.js';
import { C, disposa, gomes, gruix, quantesPreguntes } from '../js/grafic.js';
import { esquiva, radi } from '../js/disposicio.js';
import { proposa } from '../js/equips.js';
import { LLOC, ambMida, canviaLlocs, disposicio, repassa, unsAltresSeients, veinatge } from '../js/seients.js';
import { W, TINTA, TINTA2, amb, ample, c, caixa, escriu } from './dibuix.js';

const llegeix = async (f) => (await fetch(f)).json();
const [gener, maig] = await Promise.all(['gener', 'maig'].map(async (m) => (await llegeix(`dades/3r-B-${m}.json`)).sociograma));
const resultats = (soc) => ({ tot: calcula(soc), academic: calcula(soc, 'academic'), amistat: calcula(soc, 'amistat') });
const GENER = resultats(gener);
const MAIG = resultats(maig);

export const gent = GENER.tot.persones.map(p => p.nom);
export const N = gent.length;
export const qui = (nom) => gent.indexOf(nom);
export const VERA = qui('Vera');
/* Qui ha dit que Vera ajuda els altres. */
export const AJUDA = GENER.tot.persones.flatMap((p, i) => (gener.respostes[p.id]?.tries[gener.preguntes.at(-1).id]?.includes(GENER.tot.persones[VERA].id) ? [i] : []));
export const ALFABETIC = gent.map((_, i) => i).sort((a, b) => GENER.tot.persones[a].ordre - GENER.tot.persones[b].ordre);

/* Què s'ha respost a la primera pregunta, com es buidaria a mà. */
export const PRIMERA = GENER.tot.persones.map(p => (gener.respostes[p.id]?.tries[gener.preguntes[0].id] ?? []).map(id => GENER.tot.persones.findIndex(q => q.id === id)));
export const PREGUNTES = gener.preguntes.map(q => q.text);

/* De les mides del dibuix de l'app a les del vídeo. */
const K = 1.92;
const [DX, DY] = [(W - 860 * K) / 2, 118];
const x = (v) => v * K + DX;
const y = (v) => v * K + DY;
const base = { nx: 0, ny: 0, num: 0, gruix: 3, anell: 0, fet: 0, k: K, alfa: 1, fons: '#ffffff', vora: TINTA, lletra: TINTA, cnum: TINTA, ratlles: false };
const clau = (g) => `${Math.min(g.a, g.b)}-${Math.max(g.a, g.b)}-${g.tipus}-${g.mutu}`;
const ambClau = (l) => new Map(l.map(g => [clau(g), g]));

/* ---------- diana, grups i mapa ---------- */

const FONS = {
  diana(l) {
    [...l.anells].reverse().forEach((a, k, t) => {
      c.beginPath();
      c.ellipse(x(l.cx), y(l.cy), a.rx * K, a.ry * K, 0, 0, 7);
      c.fillStyle = C.anells[Math.min(3, 4 - k - 1)];
      c.fill();
      c.lineWidth = 2.5 * K;
      c.strokeStyle = '#fff';
      c.stroke();
    });
  },
  grups(l) {
    for (const t of l.taques) {
      const p = new Path2D(`M${t.punts.map(q => `${x(q.x)},${y(q.y)}`).join('L')}Z`);
      c.lineJoin = 'round';
      for (const [tinta, g] of [['#fff', t.tancat ? 38 : 33], t.tancat && [C.tinta, 31], [C.taca, 26]].filter(Boolean)) {
        c.fillStyle = c.strokeStyle = tinta;
        c.lineWidth = g * K;
        c.fill(p);
        c.stroke(p);
      }
    }
  },
  mapa(l) {
    const franja = (b) => (b.de === b.a ? String(b.de) : `${b.de}–${b.a}`);
    l.cols.forEach((q, i) => {
      l.files.forEach((f, j) => {
        c.fillStyle = i === j ? (i ? C.anells[2] : C.anells[3]) : i > j ? '#e8eefc' : '#fdf2de';
        caixa(x(q.x0 + 1.5), y(f.y0 + 1.5), (q.x1 - q.x0 - 3) * K, (f.y1 - f.y0 - 3) * K, 9 * K);
        c.fill();
      });
      escriu(franja(q), x((q.x0 + q.x1) / 2), y(l.caixa.y1 + 16), { mida: 25, fons: TINTA2 });
    });
    l.files.forEach(f => escriu(franja(f), x(l.caixa.x0 - 8), y((f.y0 + f.y1) / 2 + 4.5), { mida: 25, fons: TINTA2, alinea: 'right' }));
    escriu('Eleccions per treballar →', x((l.caixa.x0 + l.caixa.x1) / 2), y(l.caixa.y1 + 38), { mida: 27, fons: C.academic });
    c.save();
    c.translate(x(l.caixa.x0 - 50), y((l.caixa.y0 + l.caixa.y1) / 2));
    c.rotate(-Math.PI / 2);
    escriu('Eleccions per amistat →', 0, 0, { mida: 27, fons: '#8a5200' });
    c.restore();
  }
};
const quantes = (a) => (a.de === a.a ? (a.a === 1 ? '1 elecció' : `${a.a} eleccions`) : `${a.de}–${a.a} eleccions`);

function dibuix(R, vista) {
  const v = { signe: 'pos', linies: 'mutues', mapa: 'ambits', ...vista };
  const res = R[v.ambit];
  const l = disposa(R, detectaGrups(res), v, 860, 484);
  const q = quantesPreguntes(R, v);
  const totes = esquiva(gomes(R, v), l).map(g => ({ ...g, gruix: gruix(g, q), sentit: g.a < g.b ? 1 : -1 }));
  return {
    gent: res.persones.map((p, i) => {
      const r = (v.tipus === 'mapa' ? 12 : radi(p.rebudes, res.maxPos)) * K;
      return {
        ...base, x: x(l.pos[i].x), y: y(l.pos[i].y), w: 2 * r, h: 2 * r, rad: r, ny: r + 14 * K, mida: 12.5 * K, num: 1,
        gruix: (p.rebudes ? 2 : 3.4) * K, anell: p.altNeg ? 1 : 0, fons: p.altPos ? TINTA : '#ffffff',
        vora: p.respost ? TINTA : '#857996', lletra: p.respost ? TINTA : TINTA2, cnum: p.altPos ? '#ffffff' : TINTA, ratlles: !p.respost
      };
    }),
    valors: res.persones.map(p => p.rebudes),
    gomes: ambClau(v.tipus === 'mapa' ? [] : totes.filter(g => g.mutu || v.linies === 'totes')),
    totes,
    fons: () => FONS[v.tipus](l),
    textos: v.tipus === 'diana' && (() => l.anells.forEach((a, k) => escriu(quantes(a), x(l.cx), y(l.cy - a.ry + 16), { mida: 22, fons: '#6f5a92', halo: 9, colorHalo: C.anells[k + 4 - l.anells.length], alfaHalo: 1 })))
  };
}

/* Cada sociograma té el seu ordre intern: aquí es posa el d'un altre mes amb el del gener. */
function ambOrdreDelGener(posa, R) {
  const lloc = R.tot.persones.map(p => GENER.tot.persones.findIndex(q => q.id === p.id));
  const posats = (l) => l.reduce((r, v, j) => { r[lloc[j]] = v; return r; }, []);
  const canvia = (g) => ({ ...g, a: lloc[g.a], b: lloc[g.b] });
  const totes = posa.totes.map(canvia);
  return { ...posa, gent: posats(posa.gent), valors: posats(posa.valors), totes, gomes: ambClau([...posa.gomes.values()].map(canvia)) };
}

/* ---------- taula ---------- */

function taula(R) {
  const res = R.tot;
  const grups = detectaGrups(res);
  const perEleccions = (l) => [...l].sort((a, b) => res.persones[b].rebudes - res.persones[a].rebudes || res.persones[a].ordre - res.persones[b].ordre);
  const ordre = [...grups.grups.flatMap(g => perEleccions(g.membres)), ...perEleccions(ALFABETIC.filter(i => grups.de[i] < 0))];
  const lloc = ordre.reduce((m, i, k) => m.set(i, k), new Map());
  const s = 32;
  const [x0, y0] = [W / 2 - (N * s) / 2 + 60, 216];
  const cel = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const [a, b] = [R.academic.pos.m[i][j] > 0, R.amistat.pos.m[i][j] > 0];
      if (a || b) cel.push({ i, j, a: a && (R.academic.pos.m[j][i] > 0 ? 1 : 0.42), b: b && (R.amistat.pos.m[j][i] > 0 ? 1 : 0.42), x: x0 + lloc.get(j) * s, y: y0 + lloc.get(i) * s });
    }
  }
  return {
    gent: res.persones.map((p, i) => ({ ...base, x: x0 - 16, y: y0 + lloc.get(i) * s + s / 2, w: 0, h: 0, rad: 0, nx: -ample(gent[i], 23) / 2, ny: 8, mida: 23 })),
    valors: res.persones.map(p => p.rebudes),
    gomes: new Map(),
    cel,
    fons() {
      for (let k = 0; k < N; k++) {
        if (k % 2 === 0) { c.fillStyle = C.anells[3]; c.fillRect(x0, y0 + k * s, N * s, s); }
        c.fillStyle = C.anells[0];
        caixa(x0 + k * s + 2, y0 + k * s + 2, s - 4, s - 4, 5);
        c.fill();
        c.save();
        c.translate(x0 + k * s + s * 0.62, y0 - 9);
        c.rotate(-1.05);
        escriu(gent[ordre[k]], 0, 0, { mida: 20, fons: TINTA2, alinea: 'left' });
        c.restore();
      }
    }
  };
}
/* Una casella: blava per treballar, ambre per amistat i partida si són totes dues coses. */
export function casella({ a, b }, px, py, m) {
  const [e, d] = [px + 2, py + 2];
  const t = m - 4;
  c.save();
  caixa(e, d, t, t, 5);
  c.clip();
  for (const [hi, tinta, punts] of [[a, C.academic, [[0, 0], [t, 0], [0, t]]], [b, C.amistat, [[t, 0], [t, t], [0, t]]]]) {
    if (!hi) continue;
    amb(hi, () => {
      c.fillStyle = tinta;
      if (a && b) { c.beginPath(); punts.forEach(([u, v]) => c.lineTo(e + u, d + v)); c.fill(); } else c.fillRect(e, d, t, t);
    });
  }
  c.restore();
}

/* ---------- equips i seients: sempre de treball, com els proposa l'app ---------- */

/* Com a l'app: les eleccions són les de treball, però hi compten els rebuigs de tots els àmbits. */
const res = { ...GENER.academic, neg: GENER.tot.neg, hiHaNeg: GENER.tot.hiHaNeg };
const grups = detectaGrups(GENER.academic);
const REPARTITS = proposa(res, grups, 7, 1).map(e => [...e].sort((a, b) => res.persones[a].ordre - res.persones[b].ordre));

function equips() {
  const [w, h, sep] = [392, 392, 22];
  const carta = (k) => [143 + (k % 4) * (w + sep), 134 + Math.floor(k / 4) * (h + sep)];
  const persones = [];
  REPARTITS.forEach((e, k) => e.forEach((i, q) => {
    const [a, b] = carta(k);
    persones[i] = { ...base, x: a + w / 2, y: b + 102 + q * 76, w: w - 32, h: 64, rad: 14, nx: -(w - 32) / 2 + 22 + ample(gent[i], 28) / 2, ny: 10, mida: 28, vora: '#ffffff', gruix: 1 };
  }));
  return {
    gent: persones,
    valors: res.persones.map(p => p.rebudes),
    gomes: new Map(),
    fons: () => REPARTITS.forEach((_, k) => {
      caixa(...carta(k), w, h, 22);
      c.fillStyle = '#f3eefa';
      c.fill();
      escriu(`Equip ${k + 1}`, carta(k)[0] + 24, carta(k)[1] + 48, { mida: 30, pes: 700, lletra: '"Bricolage Grotesque"', alinea: 'left' });
    }),
    davant: () => REPARTITS.forEach((e, k) => e.forEach((i, q) => {
      const triats = e.filter(j => res.pos.m[i][j]).map(j => gent[j]);
      const text = !res.persones[i].respost ? 'no ha respost' : `tria ${triats.join(', ')}`;
      escriu(text, carta(k)[0] + w - 34, carta(k)[1] + 110 + q * 76, { mida: 21, pes: 500, fons: TINTA2, alinea: 'right' });
    }))
  };
}

const PLANOL = disposicio(N, 2, 4);
const S = 1.72;
const [SX, SY] = [(W - PLANOL.w * S) / 2, 208];
const veins = veinatge(PLANOL);

function seients(llista) {
  const persones = [];
  PLANOL.llocs.forEach((l, k) => {
    persones[llista[k]] = {
      ...base, x: SX + (l.x + LLOC.w / 2) * S, y: SY + (l.y + LLOC.h / 2) * S, w: (LLOC.w - 6) * S, h: (LLOC.h - 6) * S, rad: 11 * S, ny: 11, mida: 31, vora: '#cdbfe6', gruix: 2.6
    };
  });
  /* De cada persona, algú que ha triat i que té a la mateixa taula o, si no, a prop. */
  const aProp = llista.flatMap((i, k) => {
    const j = [...veins[k].taula, ...veins[k].prop].map(q => llista[q]).find(q => res.pos.m[i][q]);
    return j === undefined ? [] : [[i, j]];
  });
  return {
    gent: persones,
    valors: res.persones.map(p => p.rebudes),
    gomes: new Map(),
    aProp,
    fons() {
      const w = 280 * S;
      caixa((W - w) / 2, SY - 76, w, 42, 12);
      c.fillStyle = TINTA;
      c.fill();
      escriu('Pissarra', W / 2, SY - 47, { mida: 24, fons: '#fff' });
      c.fillStyle = C.anells[0];
      PLANOL.llocs.forEach(l => { caixa(SX + (l.x + LLOC.w / 2 - 17) * S, SY + (l.y + LLOC.h - 1) * S, 34 * S, 9 * S, 4 * S); c.fill(); });
    }
  };
}

const canviada = () => canviaLlocs(segona.ara, ...CANVI).llista;
const primera = ambMida({ ara: null, altres: [], llavor: 1 }, 2, res, grups, 4);
const segona = unsAltresSeients(primera, res, grups);
/* Dues persones que es poden canviar sense que deixi de complir-se res. */
const compleix = (l) => { const r = repassa(res, veins, l); return !r.rebuigs.length && !r.veins.length && !r.sols.length; };
export const CANVI = (() => {
  const { llista } = segona.ara;
  for (let a = 0; a < N; a++) {
    for (let b = a + 5; b < N; b++) if (compleix(canviaLlocs(segona.ara, llista[a], llista[b]).llista)) return [llista[a], llista[b]];
  }
  return [llista[0], llista[1]];
})();

/* ---------- la capsa de noms que han respost ---------- */

/* Les etiquetes de la pantalla de recollida, d'on surten les clavilles per anar a la diana. */
export const etiquetes = (caixes, situa) => ({
  gent: gent.map(nom => {
    const [a, b, w, h] = situa(caixes[`xip-${nom}`]);
    const hi = nom !== 'Ismael';
    return { ...base, x: a + w / 2, y: b + h / 2, w, h, rad: h / 2, fet: hi ? 1 : 0, nx: hi ? h * 0.32 : 0, ny: h * 0.17, mida: h * 0.5, gruix: 2, fons: hi ? TINTA : '#ffffff', vora: hi ? TINTA : '#cdbfe6', lletra: hi ? '#ffffff' : TINTA2 };
  }),
  valors: gent.map(() => 0),
  gomes: new Map()
});

/* Totes les clavilles s'apleguen en les dues del logo, ja sense nom ni número. */
export const aplegades = (p, q, r) => ({
  buides: true,
  gent: gent.map((_, i) => ({ ...base, x: (i % 2 ? p : q)[0], y: (i % 2 ? p : q)[1], w: 2 * r, h: 2 * r, rad: r, mida: 1, fons: '#f6a21c', vora: '#f6a21c', alfa: 1 })),
  valors: gent.map(() => 0),
  gomes: new Map()
});

const aula = { ...seients(ALFABETIC), aProp: null };
/* A l'aula, totes les eleccions que ha fet la classe, tant si són mútues com si no. */
const totes = (ambit) => { const v = { ambit, signe: 'pos' }; const q = quantesPreguntes(GENER, v); return gomes(GENER, v).map(g => ({ ...g, gruix: gruix(g, q), volta: 1.6, sentit: g.a < g.b ? 1 : -1 })); };
export const POSA = {
  aula,
  treball: { ...aula, gomes: ambClau(totes('academic')) },
  amistat: { ...aula, gomes: ambClau([...totes('academic'), ...totes('amistat')]) },
  diana: dibuix(GENER, { tipus: 'diana', ambit: 'tot' }),
  dianaTreball: dibuix(GENER, { tipus: 'diana', ambit: 'academic' }),
  dianaAmistat: dibuix(GENER, { tipus: 'diana', ambit: 'amistat' }),
  grups: dibuix(GENER, { tipus: 'grups', ambit: 'tot' }),
  mapa: dibuix(GENER, { tipus: 'mapa', ambit: 'tot' }),
  taula: taula(GENER),
  equips: equips(),
  seients: seients(primera.ara.llista),
  altres: seients(segona.ara.llista),
  canviats: seients(canviada()),
  maig: ambOrdreDelGener(dibuix(MAIG, { tipus: 'diana', ambit: 'tot' }), MAIG)
};

/* El que diuen la veu i els rètols ha de ser el que diuen les dades. Si una classe nova no ho complís, no es pot fer el vídeo. */
const iguals = (p, q) => p.every((v, k) => v === q[k]);
const falla = Object.entries({
  'són vint-i-sis': N === 26,
  'al gener ningú no ha triat Vera': POSA.diana.valors[VERA] === 0,
  'set persones diuen que Vera ajuda': AJUDA.length === 7,
  'al maig la trien tres persones, i són mútues': POSA.maig.valors[VERA] === 3 && new Set([...POSA.maig.gomes.values()].filter(g => g.a === VERA || g.b === VERA).map(g => g.a + g.b - VERA)).size === 3,
  'cap plànol no té rebuigs a prop ni deixa ningú sense algú que hagi triat': [primera.ara.llista, segona.ara.llista, canviada()].every(compleix),
  'l’altra proposta de seients és diferent': !iguals(primera.ara.llista, segona.ara.llista)
}).filter(([, es]) => !es);
if (falla.length) throw new Error(`Les dades no diuen el mateix que el vídeo: ${falla.map(([q]) => q).join('; ')}`);
