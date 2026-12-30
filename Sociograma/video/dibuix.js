/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Eines de dibuix del vídeo: clavilles, gomes, finestres i ressaltats sobre un llenç de 1920 × 1080. */
import { corba } from '../js/disposicio.js';
import { icona } from '../js/icones.js';

export const [W, H] = [1920, 1080];
export const VIOLETA = '#8450f5';
export const AMBRE = '#f6a21c';
export const TINTA = '#2b1b3d';
export const TINTA2 = '#6b5f7b';
export const PAGINA = '#f5f2fa';
export const LILA = '#ece5f7';
export const VERD = '#13734b';
export const TITOL = '"Bricolage Grotesque"';
export const LLETRA = 'Figtree';

export const llenc = document.querySelector('canvas');
/* On es dibuixa: el llenç o, un moment, un full a part. */
export let c = llenc.getContext('2d');
const apart = new OffscreenCanvas(W, H).getContext('2d');

/* Les lletres han de ser a punt abans de mesurar cap text. */
await Promise.all(['500 20px Figtree', '600 20px Figtree', '700 20px Figtree', `700 20px ${TITOL}`, `800 20px ${TITOL}`].map(f => document.fonts.load(f, 'aàç·')));

/* ---------- temps ---------- */

export const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mescla = (a, b, u) => a + (b - a) * u;
export const tram = (t, ini, dur) => lim((t - ini) / dur);
export const suau = (u) => u * u * (3 - 2 * u);
export const entra = (u) => 1 - (1 - u) ** 3;
export const vaive = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);
/* Com una goma que es deixa anar: passa de llarg i torna. */
export const elastic = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.exp(-6 * u) * Math.cos(10 * u));
/* Surt i s'amaga: 1 entre «ini» i «fi», amb els extrems suaus. */
export const present = (t, ini, fi, d = 0.35) => suau(tram(t, ini, d)) * (1 - suau(tram(t, fi - d, d)));

const rgb = (h) => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16));
export const color = (a, b, u) => {
  if (u <= 0 || a === b) return a;
  if (u >= 1) return b;
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, k) => Math.round(mescla(v, y[k], u)).toString(16).padStart(2, '0')).join('')}`;
};

/* ---------- formes ---------- */

export const amb = (alfa, fes) => {
  if (alfa <= 0.004) return;
  c.save();
  c.globalAlpha *= Math.min(1, alfa);
  fes();
  c.restore();
};
/* Una cosa feta de peces que se superposen, mig transparent tota de cop. */
export const enBloc = (alfa, fes) => {
  if (alfa <= 0.004) return;
  if (alfa >= 0.996) { fes(); return; }
  const desti = c;
  apart.setTransform(1, 0, 0, 1, 0, 0);
  apart.clearRect(0, 0, W, H);
  apart.setTransform(desti.getTransform());
  c = apart;
  try { fes(); } finally { c = desti; }
  desti.save();
  desti.setTransform(1, 0, 0, 1, 0, 0);
  desti.globalAlpha *= alfa;
  desti.drawImage(apart.canvas, 0, 0);
  desti.restore();
};
export const caixa = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); };
export const ombra = (y = 10, desenfoca = 34, alfa = 0.2) => { c.shadowColor = `rgba(43,27,61,${alfa})`; c.shadowBlur = desenfoca; c.shadowOffsetY = y; };

export function escriu(text, x, y, { mida = 32, pes = 600, lletra = LLETRA, fons = TINTA, alinea = 'center', halo = 0, colorHalo = '#fff', alfaHalo = 0.86 } = {}) {
  c.font = `${pes} ${mida}px ${lletra}, system-ui, sans-serif`;
  c.textAlign = alinea;
  c.textBaseline = 'alphabetic';
  if (halo) {
    c.save();
    c.globalAlpha *= alfaHalo;
    c.lineWidth = halo;
    c.lineJoin = 'round';
    c.strokeStyle = colorHalo;
    c.strokeText(text, x, y);
    c.restore();
  }
  c.fillStyle = fons;
  c.fillText(text, x, y);
}
export const ample = (text, mida, pes = 600, lletra = LLETRA) => { c.font = `${pes} ${mida}px ${lletra}, system-ui, sans-serif`; return c.measureText(text).width; };

const icones = new Map();
/* Les icones de l'app, com a camins. */
export function dibuixaIcona(nom, x, y, mida, tinta, gruix = 2) {
  if (!icones.has(nom)) {
    icones.set(nom, [...icona(nom).children].map(el => {
      const v = (k) => Number(el.getAttribute(k) || 0);
      const p = new Path2D();
      if (el.tagName === 'path') p.addPath(new Path2D(el.getAttribute('d')));
      else if (el.tagName === 'circle') p.arc(v('cx'), v('cy'), v('r'), 0, 7);
      else if (el.tagName === 'rect') p.roundRect(v('x'), v('y'), v('width'), v('height'), v('rx'));
      else if (el.tagName === 'line') { p.moveTo(v('x1'), v('y1')); p.lineTo(v('x2'), v('y2')); }
      return p;
    }));
  }
  c.save();
  c.translate(x - mida / 2, y - mida / 2);
  c.scale(mida / 24, mida / 24);
  c.lineWidth = gruix;
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = tinta;
  icones.get(nom).forEach(p => c.stroke(p));
  c.restore();
}

/* ---------- clavilles i gomes ---------- */

/* Una persona: quadre amb el nom a dins quan seu, i cercle amb el recompte quan és a la diana. */
export const COLORS = ['fons', 'vora', 'lletra', 'cnum'];
export const CAMPS = ['x', 'y', 'w', 'h', 'rad', 'nx', 'ny', 'mida', 'num', 'gruix', 'anell', 'fet', 'k', 'alfa'];
export function persona(p, nom, valor) {
  if (p.alfa <= 0.01) return;
  c.save();
  c.globalAlpha *= p.alfa;
  c.translate(p.x, p.y);
  if (p.w > 1) {
    if (p.anell > 0.02) {
      c.save();
      c.globalAlpha *= p.anell;
      caixa(-p.w / 2 - 4 * p.k, -p.h / 2 - 4 * p.k, p.w + 8 * p.k, p.h + 8 * p.k, p.rad + 4 * p.k);
      c.fillStyle = '#fff';
      c.strokeStyle = '#b3203a';
      c.lineWidth = 3 * p.k;
      c.fill();
      c.stroke();
      c.restore();
    }
    c.save();
    ombra(3 * p.k, 7 * p.k, 0.16);
    caixa(-p.w / 2, -p.h / 2, p.w, p.h, p.rad);
    c.fillStyle = p.fons;
    c.fill();
    c.restore();
    c.lineWidth = p.gruix;
    c.strokeStyle = p.vora;
    c.setLineDash(p.ratlles ? [4 * p.k, 3.5 * p.k] : []);
    c.stroke();
    c.setLineDash([]);
  }
  if (p.num > 0.02) {
    const m = Math.max(12 * p.k, p.w * 0.49);
    amb(p.num, () => escriu(String(valor), 0, m * 0.35, { mida: m, pes: 700, lletra: TITOL, fons: p.cnum }));
  }
  amb(p.fet, () => dibuixaIcona('fet', p.h * 0.62 - p.w / 2, 0, p.h * 0.54, p.lletra, 2.2));
  if (p.mida > 1) escriu(nom, p.nx, p.ny, { mida: p.mida, fons: p.lletra, halo: 3.4 * p.k * p.num });
  c.restore();
}

/* Una goma entre dues persones, amb la mateixa corba que a l'app. «creix»: quin tros se'n veu; «vibra»: com tremola. */
export function goma(p, q, g, { k, creix = 1, vibra = 0, alfa = 1 }) {
  if (creix <= 0.01 || alfa <= 0.01) return;
  const u = (o) => ({ x: o.x / k, y: o.y / k });
  const r = (o) => Math.min(o.w, o.h) / 2 / k;
  const { ini, c: m, fi } = corba(u(p), u(q), r(p) + 2, r(q) + (g.mutu ? 2 : 8), { sentit: g.sentit, volta: (g.volta ?? 1) + vibra, desp: g.desp });
  /* Tros de corba de 0 a «creix». */
  const s = Math.min(1, creix);
  const p1 = { x: mescla(ini.x, m.x, s), y: mescla(ini.y, m.y, s) };
  const p2 = { x: mescla(m.x, fi.x, s), y: mescla(m.y, fi.y, s) };
  const f = { x: mescla(p1.x, p2.x, s), y: mescla(p1.y, p2.y, s) };
  c.save();
  c.globalAlpha *= alfa;
  c.scale(k, k);
  c.lineCap = 'round';
  c.strokeStyle = c.fillStyle = g.color;
  c.lineWidth = g.gruix;
  if (g.ratlles) c.setLineDash([6, 5]);
  c.beginPath();
  c.moveTo(ini.x, ini.y);
  c.quadraticCurveTo(p1.x, p1.y, f.x, f.y);
  c.stroke();
  if (!g.mutu) {
    const a = Math.atan2(f.y - p1.y, f.x - p1.x);
    const v = { x: f.x + Math.cos(a) * 6, y: f.y + Math.sin(a) * 6 };
    c.setLineDash([]);
    c.beginPath();
    c.moveTo(v.x, v.y);
    for (const d of [0.42, -0.42]) c.lineTo(v.x - Math.cos(a + d) * 9.45, v.y - Math.sin(a + d) * 9.45);
    c.fill();
  }
  c.restore();
}

/* ---------- ressaltats ---------- */

/* El ressaltat del vídeo és el logo: una goma violeta que s'agafa a dues clavilles ambre. «u» de 0 a 1. */
export function banda([x, y, w, h], u, { rad = 18, gruix = 7, marge = 10, alfa = 1 } = {}) {
  if (u <= 0) return;
  const e = elastic(u);
  const m = marge + (1 - e) * 46;
  const [X, Y, A, B] = [x - m, y - m, w + 2 * m, h + 2 * m];
  const r = Math.min(rad + m, A / 2, B / 2);
  const d = r * (1 - Math.SQRT1_2);
  amb(alfa * lim(u * 5), () => {
    caixa(X, Y, A, B, r);
    c.lineWidth = gruix;
    c.strokeStyle = VIOLETA;
    c.stroke();
    for (const [a, b] of [[X + A - d, Y + d], [X + d, Y + B - d]]) {
      c.beginPath();
      c.arc(a, b, gruix * 2.1 * lim(u * 4), 0, 7);
      c.fillStyle = AMBRE;
      c.strokeStyle = '#fff';
      c.lineWidth = gruix * 0.6;
      c.stroke();
      c.fill();
    }
  });
}

/* Punter que es mou i toca: «punts» = [[t, x, y, toca], …]. */
export function punter(t, punts) {
  const [prim, ult] = [punts[0], punts.at(-1)];
  const alfa = present(t, prim[0], ult[0] + 0.55, 0.25);
  if (alfa <= 0) return;
  let [x, y] = [prim[1], prim[2]];
  for (let k = 1; k < punts.length; k++) {
    /* Sempre arriba una mica abans de tocar, encara que tingui poc temps. */
    const surt = Math.max(punts[k - 1][0] + 0.1, punts[k][0] - 0.75);
    const u = vaive(tram(t, surt, Math.max(0.05, punts[k][0] - 0.06 - surt)));
    x = mescla(x, punts[k][1], u);
    y = mescla(y, punts[k][2], u);
  }
  amb(alfa, () => {
    let prem = 0;
    for (const [q, a, b, toca] of punts) {
      if (!toca || t < q) continue;
      const u = tram(t, q, 0.5);
      if (u >= 1) continue;
      prem = Math.max(prem, 1 - u * 3);
      amb((1 - u) * 0.8, () => { c.beginPath(); c.arc(a, b, 14 + entra(u) * 62, 0, 7); c.lineWidth = 7; c.strokeStyle = VIOLETA; c.stroke(); });
    }
    c.translate(x, y);
    c.scale(1.9 - prem * 0.25, 1.9 - prem * 0.25);
    c.beginPath();
    for (const [a, b] of [[0, 0], [0, 25], [6, 19.5], [10, 28.5], [14.2, 26.6], [10.2, 17.8], [18, 17.4]]) c.lineTo(a, b);
    c.closePath();
    ombra(4, 10, 0.35);
    c.fillStyle = TINTA;
    c.fill();
    c.shadowColor = 'transparent';
    c.lineWidth = 2.2;
    c.lineJoin = 'round';
    c.strokeStyle = '#fff';
    c.stroke();
  });
}

/* ---------- pantalles de l'app ---------- */

const DE_PROP = new Set(['33-sala-en-falta-un', '34-per-torns']);
const imatges = new Map();
const venen = new Map();
const porta = (n) => {
  if (!venen.has(n)) {
    venen.set(n, (async () => {
      const r = await fetch(`captures/${n}.webp`);
      if (!r.ok) throw new Error(`No hi ha la captura ${n}`);
      const b = await r.blob();
      const im = await createImageBitmap(b);
      /* Les pantalles senceres, a dues terceres parts: n'hi ha prou per acostar-s'hi el doble. Les que es miren de més a prop, tal com són. */
      if (im.width === 3840 && !DE_PROP.has(n)) { im.close(); imatges.set(n, await createImageBitmap(b, { resizeWidth: 2560, resizeQuality: 'high' })); } else imatges.set(n, im);
    })().finally(() => venen.delete(n)));
  }
  return venen.get(n);
};
/* Cada captura pesa molt un cop oberta: només es guarden les del tros que es pinta i, si es diu, les que vindran aviat. */
export async function obre(noms, aviat = []) {
  for (const [nom, im] of imatges) if (!noms.includes(nom) && !aviat.includes(nom)) { im.close(); imatges.delete(nom); }
  aviat.filter(n => !imatges.has(n)).forEach(n => porta(n).catch(() => {}));
  await Promise.all(noms.filter(n => !imatges.has(n)).map(porta));
}

/* Les captures d'un sol element es van fer a tres píxels per unitat. */
export const sencera = (nom) => { const [w, h] = midaImatge(nom); return [0, 0, w / 3, h / 3]; };
/* «zona»: quin tros de captura es veu, comptant que tota la imatge fa «base» unitats d'ample. */
export function pantalla(nom, [x, y, w, h], zona = [0, 0, 1280, 720], { rad = 24, alfa = 1, ombrejat = true, base = 1280, vora = '#ddd2ee' } = {}) {
  const im = imatges.get(nom);
  if (!im || alfa <= 0.004) return;
  const pas = im.width / base;
  amb(alfa, () => {
    if (ombrejat) {
      c.save();
      ombra(18, 60, 0.24);
      caixa(x, y, w, h, rad);
      c.fillStyle = '#fff';
      c.fill();
      c.restore();
    }
    c.save();
    caixa(x, y, w, h, rad);
    c.clip();
    c.imageSmoothingQuality = 'high';
    const [a, b, d, e] = zona.map(v => v * pas);
    const k = w / d;
    c.drawImage(im, x - a * k, y - b * k, im.width * k, im.height * k);
    c.restore();
    if (vora) {
      caixa(x, y, w, h, rad);
      c.lineWidth = 2;
      c.strokeStyle = vora;
      c.stroke();
    }
  });
}
export const midaImatge = (nom) => { const im = imatges.get(nom); return im ? [im.width, im.height] : [1, 1]; };
/* On cau, a la pantalla del vídeo, un element d'una captura. */
export const situa = ([x, y, w, h], [X, Y, A], [zx, zy, zw]) => { const k = A / zw; return [X + (x - zx) * k, Y + (y - zy) * k, w * k, h * k]; };
/* Passa d'un enquadrament a un altre: «passos» = [[t, [x, y, w, h], durada], …]. */
export function enquadra(t, passos) {
  let z = passos[0][1];
  for (const [ini, nova, dur = 0.8] of passos.slice(1)) {
    if (t < ini) break;
    const u = vaive(tram(t, ini, dur));
    z = z.map((v, k) => mescla(v, nova[k], u));
  }
  return z;
}
