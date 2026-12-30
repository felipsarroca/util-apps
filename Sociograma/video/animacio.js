/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* El vídeo promocional, fotograma a fotograma: pinta(t) dona sempre la mateixa imatge per al mateix segon.
   Els moments no són números: surten de temps.json, que diu quan sona cada paraula de veu.txt. */
import {
  AMBRE, CAMPS, COLORS, H, LILA, PAGINA, TINTA, TINTA2, TITOL, VERD, VIOLETA, W, amb, ample, banda, c, caixa, color, dibuixaIcona,
  elastic, enBloc, enquadra, entra, escriu, goma, llenc, mescla, midaImatge, obre, ombra, pantalla, persona, present, punter, sencera, situa, suau, tram, vaive
} from './dibuix.js';
import { AJUDA, ALFABETIC, CANVI, N, POSA, PREGUNTES, PRIMERA, VERA, aplegades, casella, etiquetes, gent, qui } from './poses.js';

const [temps, CAIXES] = await Promise.all(['temps.json', 'captures/caixes.json'].map(async f => (await fetch(f)).json()));

/* ---------- quan passa cada cosa ---------- */

const frase = (e, f = 1) => temps.escenes[e - 1].frases[f - 1];
const ini = (e, f) => frase(e, f).ini;
const fi = (e, f) => frase(e, f).fi;
/* El moment en què comença a sonar una paraula. */
const mot = (e, f, paraula) => {
  const m = frase(e, f).mots.find(x => x[0].startsWith(paraula));
  if (!m) throw new Error(`«${paraula}» no surt a l'escena ${e}, frase ${f}`);
  return m[1];
};
const ESCENES = temps.escenes.length;
const DURADA = temps.durada;
/* Cada escena comença una mica abans que la veu. */
const comenca = (e) => (e > ESCENES ? DURADA : e === 1 ? 0 : ini(e, 1) - 0.4);
const escena = (t) => { let e = ESCENES; while (e > 1 && t < comenca(e)) e--; return e; };

/* ---------- les finestres de l'app ---------- */

const GRAN = [128, 72, 1664, 936];
const DOCENT = [40, 40, 1130, 635.6];
const ALUMNE = [690, 366, 1190, 669.4];
const zonaFinal = [796, 52, 484, 272.25];

/* ---------- on és cadascú ---------- */

const LOGO = { x: 960, y: 300, k: 6.2 };
const clavilla = (a, b) => [LOGO.x + (a - 32) * LOGO.k, LOGO.y + (b - 32) * LOGO.k];
/* La diana amb Vera de prop s'ha de poder mirar un moment: la classe no torna a seure fins que la veu diu «la teva taula». */
const SEUEN = mot(2, 5, 'teva') - 0.2;
/* El canvi de seients a mà: es toca una persona, se'n toca una altra i es canvien. */
const CANVIA = mot(8, 3, 'canvia');
const TOCS = [0.1, 0.55].map(q => CANVIA + q * Math.min(1.25, comenca(9) - CANVIA));
/* «quiet»: quants segons s'ha de veure el dibuix acabat, com a mínim, perquè s'entengui. */
const POSES = [
  { t: -1, posa: POSA.aula, dur: 0.1 },
  { t: mot(2, 2, 'treballaria') - 0.1, posa: POSA.treball, dur: 0.1, gomes: 0.5 },
  { t: mot(2, 2, 'passaria') - 0.1, posa: POSA.amistat, dur: 0.1, gomes: 0.6 },
  { t: ini(2, 3) - 0.35, posa: POSA.diana, dur: 1, escalona: 0.4 },
  { t: SEUEN, posa: POSA.aula, dur: 0.8, escalona: 0.25, quiet: 0.5, nom: 'la classe, asseguda' },
  /* Mentre es veuen les pantalles, la classe ja es posa on hi ha els noms de la llista. */
  { t: comenca(5), posa: etiquetes(CAIXES, b => situa(b, GRAN, zonaFinal)), dur: 0.01 },
  { t: ini(6, 1) + 0.05, posa: POSA.diana, dur: 0.85, escalona: 0.4, linies: mot(6, 2, 'línia') - 0.15 },
  { t: mot(6, 3, 'blau') - 0.35, posa: POSA.dianaTreball, dur: 0.5, escalona: 0.08, quiet: 0.6, nom: 'la diana de treball' },
  { t: mot(6, 3, 'ambre') - 0.35, posa: POSA.dianaAmistat, dur: 0.5, escalona: 0.08, quiet: 0.6, nom: 'la diana d’amistat' },
  { t: ini(6, 4) - 0.2, posa: POSA.grups, dur: 0.55, escalona: 0.08, quiet: 1, nom: 'els grups' },
  { t: ini(6, 5) - 0.2, posa: POSA.mapa, dur: 0.55, escalona: 0.08, quiet: 1, nom: 'el mapa' },
  { t: ini(6, 6) - 0.2, posa: POSA.taula, dur: 0.55, escalona: 0.1, quiet: 1, nom: 'la taula' },
  { t: mot(6, 7, 'entendre') - 0.1, posa: POSA.diana, dur: 0.6, escalona: 0.12 },
  { t: comenca(8) + 0.05, posa: POSA.equips, dur: 0.8, escalona: 0.25, quiet: 0.4, nom: 'els equips' },
  { t: mot(8, 1, 'seients') - 0.15, posa: POSA.seients, dur: 0.85, escalona: 0.3, quiet: 1.5, nom: 'els seients' },
  { t: mot(8, 3, 'altra') + 0.1, posa: POSA.altres, dur: 0.7, escalona: 0.25 },
  { t: TOCS[1] + 0.05, posa: POSA.canviats, dur: 0.5 },
  { t: comenca(9) + 0.1, posa: POSA.diana, dur: 0.95, escalona: 0.35 },
  { t: mot(9, 3, 'maig') - 0.15, posa: POSA.maig, dur: 1.05, escalona: 0.3 },
  { t: comenca(11) - 0.02, posa: POSA.diana, dur: 0.01 },
  { t: ini(11, 3) - 0.45, posa: aplegades(clavilla(51.5, 17), clavilla(12.5, 47), 11 * LOGO.k), dur: 0.75, escalona: 0.35 }
];
/* Si la veu va de pressa, el moviment s'escurça: sempre s'ha acabat abans que comenci el següent. */
POSES.forEach((p, k) => {
  p.escalona ??= 0;
  const hi = (POSES[k + 1]?.t ?? DURADA) - p.t;
  const f = Math.min(1, hi / (p.dur + p.escalona + 0.02));
  p.dur *= f;
  p.escalona *= f;
});
const torn = (i) => ((i * 11) % N) / N;

function estat(t) {
  let k = POSES.length - 1;
  while (k > 0 && t < POSES[k].t) k--;
  const ara = POSES[k];
  const abans = POSES[k - 1] ?? ara;
  const avenc = gent.map((_, i) => vaive(tram(t, ara.t + torn(i) * ara.escalona, ara.dur)));
  const persones = gent.map((_, i) => {
    const [a, b, u] = [abans.posa.gent[i], ara.posa.gent[i], avenc[i]];
    if (u >= 1 || a === b) return { ...b };
    if (u <= 0) return { ...a };
    const p = {};
    CAMPS.forEach(q => { p[q] = mescla(a[q], b[q], u); });
    COLORS.forEach(q => { p[q] = color(a[q], b[q], u); });
    if (ara.posa.buides) { const v = Math.max(0, 1 - u * 5); p.num = a.num * v; p.mida = a.mida * v; }
    p.ratlles = u < 0.5 ? a.ratlles : b.ratlles;
    /* Volen fent un arc, no en línia recta. */
    const arc = Math.min(120, Math.hypot(b.x - a.x, b.y - a.y) * 0.16) * Math.sin(Math.PI * u);
    p.y -= arc;
    return p;
  });
  return { k, ara, abans, avenc, persones, valors: gent.map((_, i) => (avenc[i] < 0.5 ? abans : ara).posa.valors[i]) };
}

/* Quan s'estira cada goma nova. Les de Vera, al maig, omplen la pausa: una, dues i, quan es diu «tres», la tercera. */
const PAUSA = (() => {
  const arriben = mot(9, 3, 'maig') + 1;
  const ultima = Math.min(Math.max(mot(9, 3, 'tres'), arriben + 0.7), comenca(10) - 0.8);
  return [0, 1, 2].map(k => mescla(Math.min(arriben, ultima - 0.5), ultima, k / 2));
})();
const DE_VERA = [...POSA.maig.gomes.values()].filter(g => g.a === VERA || g.b === VERA);
const TRIEN = [...new Set(DE_VERA.map(g => (g.a === VERA ? g.b : g.a)))];
function neix(p, g) {
  if (p.posa === POSA.maig && (g.a === VERA || g.b === VERA)) return PAUSA[TRIEN.indexOf(g.a === VERA ? g.b : g.a)];
  const r = torn(g.a * 3 + g.b);
  if (p.linies) return Math.max(p.linies, p.t + p.escalona + p.dur * 0.7) + r * 0.7;
  return p.t + (p.gomes ? r * p.gomes : p.escalona + p.dur * 0.7 + r * 0.45 * Math.min(1, p.dur / 0.8));
}

function pintaGomes(t, { ara, abans, avenc, persones }, llum) {
  const claus = new Set([...abans.posa.gomes.keys(), ...ara.posa.gomes.keys()]);
  for (const clau of claus) {
    const [vella, nova] = [abans.posa.gomes.get(clau), ara.posa.gomes.get(clau)];
    const g = nova ?? vella;
    let [creix, vibra] = [1, 0];
    if (nova && !(vella && abans.posa !== ara.posa)) {
      const t0 = neix(ara, g);
      creix = entra(tram(t, t0, 0.42));
      if (t > t0 + 0.3) vibra = Math.exp(-5.5 * (t - t0 - 0.3)) * Math.sin(30 * (t - t0 - 0.3)) * 1.5;
    } else if (nova) {
      const m = Math.max(avenc[g.a], avenc[g.b]);
      vibra = Math.sin(Math.PI * m) * 1.2;
      const f = t - ara.t - ara.dur - ara.escalona;
      if (f > 0) vibra = Math.exp(-6 * f) * Math.sin(22 * f) * 0.4;
    } else creix = 1 - entra(tram(t, ara.t + torn(g.a + g.b) * 0.1, Math.min(0.28, ara.dur + 0.02)));
    /* Una goma que ja hi era canvia de forma a poc a poc, no de cop. */
    const entremig = (q, d) => (nova && vella ? mescla((vella[q] ?? d) * (q === 'gruix' ? 1 : vella.sentit * nova.sentit), nova[q] ?? d, avenc[g.a]) : g[q] ?? d);
    goma(persones[g.a], persones[g.b], { ...g, volta: entremig('volta', 1), desp: entremig('desp', 0), gruix: entremig('gruix', 2) }, { k: persones[g.a].k, creix, vibra, alfa: llum(g.a, g.b) });
  }
}

/* ---------- càmera ---------- */

const D = POSA.diana.gent;
const MIG_DIANA = [960, 582];
const COSTAT = [960 + (960 - 632) / 0.74, 582 - (596 - 540) / 0.74, 0.74];
const CAMERA = [
  [-1, [960, 520, 1.1]],
  [0, [960, 510, 1.02], 3.2],
  [mot(1, 2, 'saps') - 0.5, [960, 640, 1.22], 1.3],
  [ini(2, 1) - 0.3, [960, 500, 1.02], 0.9],
  /* «Al centre» i «a fora» s'entenen amb la diana sencera; la càmera només s'acosta quan es parla de Vera. */
  [ini(2, 3) - 0.35, [...MIG_DIANA, 1.04], 1.3],
  [mot(2, 4, 'vera') - 0.75, [D[VERA].x - 300, D[VERA].y + 165, 1.5], 1.2],
  [SEUEN, [960, 500, 1.02], 0.95],
  [comenca(6) - 0.02, [960, 540, 1], 0.01],
  [ini(6, 7) - 0.3, COSTAT, 0.9],
  [comenca(8) - 0.1, [960, 540, 1], 0.7],
  [comenca(9) + 0.1, [...MIG_DIANA, 1], 0.9],
  [mot(9, 2, 'gener') - 0.1, [D[VERA].x - 190, D[VERA].y + 130, 1.75], 1.3],
  [mot(9, 3, 'maig') - 0.15, [mescla(960, POSA.maig.gent[VERA].x, 0.8), mescla(582, POSA.maig.gent[VERA].y, 0.75), 1.6], 1.15],
  [fi(9, 3) + 0.15, [...MIG_DIANA, 1], 1.3],
  [comenca(11) - 0.02, [...MIG_DIANA, 1.06], 0.01],
  [comenca(11), [...MIG_DIANA, 1], 3],
  [ini(11, 3) - 0.45, [960, 540, 1], 0.5]
];
function camera(t) {
  let [px, py, z] = CAMERA[0][1];
  for (const [t0, v, dur] of CAMERA.slice(1)) {
    if (t < t0) break;
    const u = vaive(tram(t, t0, dur));
    [px, py, z] = [mescla(px, v[0], u), mescla(py, v[1], u), Math.exp(mescla(Math.log(z), Math.log(v[2]), u))];
  }
  return [px, py, z];
}

/* ---------- el món: clavilles i gomes ---------- */

/* Quan es veu la classe i, si no, les pantalles de l'app. */
const FINESTRES = [[comenca(3), comenca(6)], [comenca(10), comenca(11)]];
const veu = (t) => 1 - Math.max(...FINESTRES.map(([a, b]) => suau(tram(t, a, 0.45)) * (t < b ? 1 : 0)));

/* Qui es ressalta i quan: la goma violeta l'encercla. */
const MIRA = [
  [mot(2, 3, 'més') - 0.1, ini(2, 4) - 0.05, [qui('Dídac')]],
  [mot(2, 4, 'cap') - 0.4, mot(2, 4, 'vera') - 0.2, [qui('Sergi')]],
  [mot(2, 4, 'cap') - 0.25, SEUEN + 0.05, [VERA]],
  [mot(9, 2, 'vera') - 0.6, mot(9, 3, 'maig') - 0.2, [VERA]],
  [mot(11, 2, 'mirar') - 0.45, ini(11, 3) - 0.35, ['Vera', 'Sergi', 'Hugo'].map(qui)]
];
const TOCA = mot(7, 1, 'nom') - 0.05;
const FITXA = [TOCA, comenca(8) - 0.05];
const ELLA = POSA.diana.totes.filter(g => g.a === VERA || g.b === VERA);
const SEVES = new Set([VERA, ...ELLA.flatMap(g => [g.a, g.b])]);
const SET = mot(7, 3, 'set');

function mon(t) {
  const v = veu(t);
  if (v <= 0.004) return;
  const e = estat(t);
  const [cx, cy, z] = camera(t);
  /* A la fitxa, com a l'app: només destaca qui es mira i a qui ha triat. */
  const tria = present(t, ...FITXA, 0.3);
  const ajuda = present(t, SET - 0.1, ini(7, 4) - 0.05, 0.3);
  const claror = (i) => mescla(1, Math.max(SEVES.has(i) ? 1 - ajuda * 0.75 : 0.2, i === VERA ? 1 : 0, AJUDA.includes(i) ? ajuda : 0), tria);
  const llum = (a, b) => mescla(1, 0.1, tria) * Math.min(1, e.persones[a].alfa, e.persones[b].alfa);
  amb(v, () => {
    c.translate(W / 2, H / 2);
    c.scale(z, z);
    c.translate(-cx, -cy);
    const u = suau(tram(t, e.ara.t, Math.max(0.05, (e.ara.dur + e.ara.escalona) * 0.8)));
    if (e.abans.posa.fons !== e.ara.posa.fons) enBloc(1 - u, () => e.abans.posa.fons?.());
    enBloc((e.abans.posa.fons === e.ara.posa.fons ? 1 : u) * mescla(1, 0.55, tria), () => e.ara.posa.fons?.());
    pintaGomes(t, e, llum);
    ELLA.forEach((g, k) => goma(e.persones[g.a], e.persones[g.b], g, { k: e.persones[g.a].k, creix: entra(tram(t, TOCA + 0.1 + k * 0.04, 0.4)), alfa: tria * (1 - ajuda * 0.75) }));
    if (e.ara.posa.textos) amb(u * (1 - tria), () => e.ara.posa.textos());
    if (e.abans.posa.textos && e.abans.posa !== e.ara.posa) amb(1 - tram(t, e.ara.t, 0.2), () => e.abans.posa.textos());
    pintaCaselles(t, e);
    /* Els que ja són a lloc, a sota; els que volen, a sobre. */
    gent.map((_, i) => i).sort((a, b) => (e.avenc[a] > 0 && e.avenc[a] < 1) - (e.avenc[b] > 0 && e.avenc[b] < 1)).forEach(i => {
      const p = e.persones[i];
      const salt = AJUDA.includes(i) && t > SET ? Math.sin(Math.PI * tram(t, SET + AJUDA.indexOf(i) * 0.1, 0.45)) : 0;
      let valor = e.valors[i];
      /* Al maig, cada goma que arriba a Vera és una persona més: al final, les que diu l'app (ho comprova poses.js). */
      if (i === VERA && e.ara.posa === POSA.maig && t > e.ara.t) valor = PAUSA.filter(q => t > q + 0.25).length;
      if (i === VERA && e.ara.posa === POSA.maig) p.gruix = valor ? 2 * p.k : 3.4 * p.k;
      amb(claror(i), () => {
        if (salt) { c.translate(0, -salt * 26); }
        if (AJUDA.includes(i) && ajuda > 0) { p.vora = color(p.vora, VIOLETA, ajuda); p.gruix = mescla(p.gruix, 7, ajuda); }
        persona(p, gent[i], valor);
      });
    });
    const darrere = (e.ara.posa.davant ? suau(tram(t, e.ara.t + e.ara.dur + e.ara.escalona - 0.1, 0.3)) : 0);
    amb(darrere, () => e.ara.posa.davant());
    if (e.abans.posa.davant) amb(1 - tram(t, e.ara.t, 0.12), () => e.abans.posa.davant());
    vinclesDeSeients(t, e);
    marques(t, e);
    for (const [a, b, quins] of MIRA) {
      if (t < a || t > b + 0.3) continue;
      quins.forEach((i, k) => {
        const p = e.persones[i];
        const w = Math.max(p.w, ample(gent[i], p.mida)) + 14;
        const alt = p.w > 0 && p.num > 0.5 ? p.h + p.mida * 1.25 : p.h;
        banda([p.x - w / 2, p.y - p.h / 2, w, alt], tram(t, a + k * 0.16, 0.7), { rad: 40, marge: 12, gruix: 6, alfa: 1 - tram(t, b, 0.25) });
      });
    }
  });
}

/* Les eleccions, de goma a casella. */
function pintaCaselles(t, { ara, abans }) {
  const [entrant, sortint] = [ara.posa === POSA.taula, abans.posa === POSA.taula];
  if (!entrant && !sortint) return;
  POSA.taula.cel.forEach((q, k) => {
    const r = (k % 13) / 13;
    const u = entrant ? vaive(tram(t, ara.t + r * 0.12, ara.dur)) : 1;
    const d = sortint ? tram(t, ara.t + r * 0.08, 0.22) : 0;
    const orig = abans.posa.gent;
    const [ox, oy] = [(orig[q.i].x + orig[q.j].x) / 2, (orig[q.i].y + orig[q.j].y) / 2];
    amb(Math.min(1, u * 2) * (1 - d), () => casella(q, entrant ? mescla(ox, q.x, u) : q.x, entrant ? mescla(oy, q.y, u) : q.y, 32));
  });
}

/* La pregunta de l'inici: des del lloc de Vera, una goma busca a qui s'ha d'agafar. */
function marques(t, e) {
  const [a, b] = [mot(1, 2, 'saps') + 0.1, mot(2, 2, 'treballaria') - 0.15];
  const alfa = present(t, a, b, 0.25);
  if (alfa <= 0) return;
  const p = e.persones[VERA];
  const cami = ['Pol', 'Leo', 'Ismael', 'Fatou', 'Gerard', 'Laia', 'Laia'].map(n => e.persones[qui(n)]);
  const u = tram(t, a, b - a) * (cami.length - 1);
  const k = Math.min(cami.length - 2, Math.floor(u));
  const s = vaive(u - k);
  const surt = entra(tram(t, a, 0.4));
  const x = mescla(p.x, mescla(cami[k].x, cami[k + 1].x, s), surt);
  /* A la vora de dalt de cada taula, per no tapar-ne el nom. */
  const y = mescla(p.y, mescla(cami[k].y, cami[k + 1].y, s), surt) - p.h / 2;
  amb(alfa, () => {
    c.beginPath();
    c.moveTo(p.x, p.y - p.h / 2);
    c.quadraticCurveTo((p.x + x) / 2 + Math.sin(t * 7) * 26, (p.y + y) / 2 - 70, x, y);
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.strokeStyle = VIOLETA;
    c.stroke();
    c.beginPath();
    c.arc(x, y, 33, 0, 7);
    ombra(6, 18, 0.3);
    c.fillStyle = AMBRE;
    c.fill();
    c.shadowColor = 'transparent';
    c.lineWidth = 5;
    c.strokeStyle = '#fff';
    c.stroke();
    escriu('?', x, y + 15, { mida: 44, pes: 800, lletra: TITOL });
  });
}

/* Qui té a prop algú que ha triat: una goma curta entre les dues taules. */
function vinclesDeSeients(t, e) {
  const { posa, t: t0, dur, escalona } = e.ara;
  if (!posa.aProp) return;
  const a = posa === POSA.seients ? mot(8, 2, 'prop') - 0.2 : t0 + dur + escalona;
  posa.aProp.forEach(([i, j], k) => {
    const [p, q] = [e.persones[i], e.persones[j]];
    const u = entra(tram(t, a + (k / N) * (posa === POSA.seients ? 0.6 : 0.2), 0.35));
    if (u <= 0) return;
    const costat = Math.abs(p.y - q.y) < 10;
    const [x0, y0] = costat ? [p.x, p.y - p.h / 2 + 4] : [p.x + p.w / 2 - 20, p.y];
    const [x1, y1] = costat ? [q.x, q.y - q.h / 2 + 4] : [q.x + q.w / 2 - 20, q.y];
    c.save();
    c.beginPath();
    c.moveTo(x0, y0);
    const [mx, my] = costat ? [(x0 + x1) / 2, y0 - 62] : [x0 + 70, (y0 + y1) / 2];
    c.quadraticCurveTo(mescla(x0, mx, u), mescla(y0, my, u), mescla(x0, x1, u), mescla(y0, y1, u) - (costat ? Math.sin(Math.PI * u) * 30 : 0));
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.strokeStyle = '#2458c5';
    c.stroke();
    c.restore();
  });
}

/* ---------- la barra de l'app ---------- */

const VISTES = [['diana', 'Diana'], ['grups', 'Grups'], ['mapa', 'Mapa'], ['matriu', 'Taula'], ['equips', 'Equips'], ['seients', 'Seients']];
const AMBITS = [[null, 'Tots dos'], ['academic', 'Acadèmic'], ['amistat', 'Amistat']];
const MIDA = 27;
const mesura = (l) => l.map(([ico, text]) => ample(text, MIDA) + (ico ? 38 : 0) + 42);
function tires(t, alfa, x, y, llista, passos, fosc) {
  const w = mesura(llista);
  const inicis = w.reduce((r, v) => [...r, r.at(-1) + v], [0]);
  let [mx, mw] = [inicis[passos[0][1]], w[passos[0][1]]];
  let actiu = passos[0][1];
  for (const [t0, k] of passos.slice(1)) {
    if (t < t0) break;
    const u = elastic(tram(t, t0, 0.55));
    [mx, mw] = [mescla(mx, inicis[k], u), mescla(mw, w[k], u)];
    actiu = k;
  }
  amb(alfa, () => {
    caixa(x - 6, y - 6, inicis.at(-1) + 12, 70, 20);
    c.fillStyle = LILA;
    c.fill();
    c.save();
    if (!fosc) ombra(3, 10, 0.16);
    caixa(x + mx, y, mw, 58, 15);
    c.fillStyle = fosc ? TINTA : '#fff';
    c.fill();
    c.restore();
    llista.forEach(([ico, text], k) => {
      const seu = k === actiu ? (fosc ? '#fff' : TINTA) : '#645873';
      if (ico) dibuixaIcona(ico, x + inicis[k] + 36, y + 29, 28, k === actiu && !fosc ? { academic: '#2458c5', amistat: '#c27000' }[ico] ?? seu : seu, 2);
      escriu(text, x + inicis[k] + (ico ? 59 : 21), y + 38, { mida: MIDA, fons: seu, alinea: 'left' });
    });
  });
  return inicis.at(-1);
}
function barra(t) {
  const alfa = present(t, ini(6, 2) - 0.1, comenca(9) + 0.25, 0.3);
  if (alfa <= 0) return;
  const [w1, w2] = [VISTES, AMBITS].map(l => mesura(l).reduce((a, b) => a + b, 0));
  const x = (W - w1 - w2 - 40) / 2;
  tires(t, alfa, x, 30, VISTES, [[0, 0], [ini(6, 4) - 0.25, 1], [ini(6, 5) - 0.25, 2], [ini(6, 6) - 0.25, 3], [mot(6, 7, 'entendre') - 0.15, 0], [comenca(8) + 0.05, 4], [mot(8, 1, 'seients') - 0.2, 5]], true);
  tires(t, alfa, x + w1 + 40, 30, AMBITS, [[0, 0], [mot(6, 3, 'blau') - 0.4, 1], [mot(6, 3, 'ambre') - 0.4, 2], [ini(6, 4) - 0.25, 0], [comenca(8) + 0.1, 1]], false);
}

/* ---------- escenes ---------- */

/* Una finestra que entra des d'un costat i se'n va. */
const llisca = (t, [a, b], [dx, dy], dur = 0.6) => { const u = 1 - entra(tram(t, a, dur)); const v = tram(t, b, 0.4) ** 2; return [dx * u + dx * v, dy * u + dy * v]; };

const PASSOS = ['Prepara', 'Recull', 'Resultats'];
function aMa(t) {
  const [a, b] = [comenca(3), ini(3, 2) - 0.15];
  if (t < a || t > b + 0.6) return;
  const u = entra(tram(t, a, 0.5));
  const v = tram(t, b, 0.5) ** 2;
  c.save();
  c.translate(W / 2 - v * 700, 540 + (1 - u) * 1100 - v * 1300);
  c.rotate(-0.025 - v * 0.5);
  c.translate(-790, -480);
  ombra(20, 60, 0.28);
  c.fillStyle = '#fffef9';
  c.fillRect(0, 0, 1580, 960);
  c.shadowColor = 'transparent';
  c.lineWidth = 1.4;
  c.strokeStyle = '#cfdcef';
  c.beginPath();
  for (let q = 1; q * 33 < 1580; q++) { c.moveTo(q * 33, 0); c.lineTo(q * 33, 960); }
  for (let q = 1; q * 33 < 960; q++) { c.moveTo(0, q * 33); c.lineTo(1580, q * 33); }
  c.stroke();
  const llapis = '"Segoe Print", "Ink Free", cursive';
  const gris = '#4a4a55';
  const escrit = tram(t, a + 0.25, b - a - 0.3) * N;
  escriu(PREGUNTES[0], 40, 44, { mida: 27, pes: 400, lletra: llapis, fons: gris, alinea: 'left' });
  for (let i = 0; i < N; i++) {
    const y = 66 + 33 * (i + 1);
    const nom = gent[ALFABETIC[i]];
    amb(0.92, () => {
      escriu(nom, 40, y + 25, { mida: 21, pes: 400, lletra: llapis, fons: gris, alinea: 'left' });
      escriu(nom.slice(0, 2), 214 + 33 * i, 90, { mida: 16, pes: 400, lletra: llapis, fons: gris });
    });
    if (i > escrit) continue;
    c.strokeStyle = '#33415f';
    c.lineWidth = 3;
    c.lineCap = 'round';
    const tries = PRIMERA[ALFABETIC[i]];
    for (const j of tries) {
      const [x, m] = [214 + 33 * ALFABETIC.indexOf(j) + ((i * 7 + j * 3) % 5) - 2, y + 16 + ((i + j * 5) % 5) - 2];
      c.beginPath();
      c.moveTo(x - 8, m - 8); c.lineTo(x + 8, m + 7);
      c.moveTo(x + 7, m - 9); c.lineTo(x - 8, m + 8);
      c.stroke();
    }
    escriu(String(tries.length), 1090, y + 26, { mida: 22, pes: 400, lletra: llapis, fons: '#b3203a' });
  }
  const notes = [[1250, 210, 'I la pregunta 2?', 0.3], [1250, 340, `${PREGUNTES.length} preguntes ×`, 0.5], [1250, 388, `${N} alumnes…`, 0.55], [1250, 540, 'I qui rep més?', 0.7], [1250, 690, 'Falta el dibuix!', 0.85]];
  notes.forEach(([x, y, text, q]) => amb(tram(escrit / N, q, 0.05), () => escriu(text, x, y, { mida: 30, pes: 400, lletra: llapis, fons: '#33415f', alinea: 'left' })));
  c.restore();
}

function tresPassos(t) {
  const a = ini(3, 2) - 0.1;
  const b = comenca(4);
  if (t < a || t > b + 0.5) return;
  const surt = suau(tram(t, b, 0.4));
  c.save();
  c.globalAlpha *= 1 - surt;
  c.translate(0, -surt * 260);
  const xs = [430, 960, 1490];
  const l = entra(tram(t, a + 0.1, 0.75));
  c.beginPath();
  c.moveTo(xs[0], 490);
  c.lineTo(mescla(xs[0], xs[2], l), 490 + Math.sin(t * 34) * 9 * Math.exp(-4 * Math.max(0, t - a - 0.6)));
  c.lineWidth = 16;
  c.lineCap = 'round';
  c.strokeStyle = VIOLETA;
  c.stroke();
  PASSOS.forEach((nom, k) => {
    const u = elastic(tram(t, a + 0.1 + k * 0.27, 0.7));
    if (u <= 0) return;
    c.save();
    c.translate(xs[k], 490);
    c.scale(u, u);
    c.beginPath();
    c.arc(0, 0, 104, 0, 7);
    ombra(12, 34, 0.25);
    c.fillStyle = k === 0 ? TINTA : '#fff';
    c.fill();
    c.shadowColor = 'transparent';
    c.lineWidth = 7;
    c.strokeStyle = TINTA;
    c.stroke();
    escriu(String(k + 1), 0, 40, { mida: 116, pes: 700, lletra: TITOL, fons: k === 0 ? '#fff' : TINTA });
    escriu(nom, 0, 206, { mida: 66, pes: 700, lletra: TITOL });
    c.restore();
  });
  c.restore();
}

/* Encercla un element d'una captura mentre s'enfoca. */
const ressalta = (t, a, b, clau, marc, zona, mes = {}) => {
  if (t < a || t > b + 0.25) return;
  banda(situa(CAIXES[clau], marc, zona), tram(t, a, 0.65), { alfa: 1 - tram(t, b, 0.22), ...mes });
};

function prepara(t) {
  const [a, b] = [comenca(4), comenca(5)];
  if (t < a || t > b + 0.45) return;
  const [dx, dy] = llisca(t, [a + 0.05, b], [0, 1100]);
  const marc = [GRAN[0] + dx, GRAN[1] + dy, GRAN[2], GRAN[3]];
  const feta = mot(4, 1, 'qüestionari') - 0.35;
  const zona = enquadra(t, [[0, [0, 0, 1280, 720]], [mot(4, 1, 'llista') - 0.45, [0, 62, 900, 506.25], 0.8], [feta - 0.1, [216, 40, 1060, 596.25], 0.8], [ini(4, 2) - 0.25, [325, 120, 736, 414], 0.7]]);
  const enganxa = mot(4, 1, 'llista') - 0.05;
  pantalla(t < enganxa ? '20-prepara-comenca' : '21-llista-enganxada', marc, zona);
  pantalla('22-questionari-recomanat', marc, zona, { alfa: tram(t, feta, 0.25), ombrejat: false });
  ressalta(t, enganxa + 0.05, feta - 0.2, 'llista', marc, zona);
  ressalta(t, mot(4, 1, 'ja') - 0.05, ini(4, 2) - 0.2, 'preguntes', marc, zona, { marge: 4 });
  const canvia = mot(4, 2, 'preguntes') - 0.45;
  [['ambit', canvia], ['sentit', canvia + 0.35], ['maxim', Math.max(canvia + 0.7, mot(4, 2, 'respostes') - 0.45)]].forEach(([k, t0]) => ressalta(t, t0, b - 0.1, k, marc, zona, { rad: 14, marge: 8, gruix: 6 }));
}

/* Quina captura toca segons el moment, amb una fosa curta. */
function seguit(t, passos, marc, zona, mes) {
  passos.forEach(([t0, nom], k) => { if (t >= t0) pantalla(nom, marc, zona, { ...mes, alfa: k ? tram(t, t0, 0.14) : 1, ombrejat: !k && (mes?.ombrejat ?? true) }); });
}

function recull(t) {
  const [a, b] = [comenca(5), comenca(6)];
  if (t < a || t > b + 0.25) return;
  const mou = mot(5, 1, 'cadascú') - 0.4;
  const [torns, paper, falta] = [ini(5, 2) - 0.2, mot(5, 2, 'paper') - 0.45, ini(5, 3) - 0.3];
  const respon = [mou + 0.75, mou + 1.35, mou + 1.95];
  if (t < falta + 0.5) {
    const [dx, dy] = llisca(t, [a + 0.05, torns], [0, 1100]);
    const u = vaive(tram(t, mou, 0.8));
    const marc = GRAN.map((v, k) => mescla(v, DOCENT[k], u));
    marc[0] += dx;
    marc[1] += dy;
    const codi = mot(5, 1, 'codi');
    const zona = enquadra(t, [[0, [0, 0, 1280, 720]], [codi - 0.5, [20, 150, 860, 483.75], 0.7], [mou, [0, 0, 1280, 720], 0.8]]);
    seguit(t, [[0, '31-sala-oberta'], [respon[0] + 0.3, '32-sala-05'], [respon[1] + 0.2, '32-sala-09'], [respon[2] + 0.4, '32-sala-a-mig-respondre'], [respon[2] + 1.2, '32-sala-20']], marc, zona);
    ressalta(t, codi - 0.1, mou - 0.15, 'sala-dades', marc, zona, { marge: 6 });
    const [ax] = llisca(t, [mou + 0.1, torns], [1300, 0]);
    const seu = [ALUMNE[0] + ax, ALUMNE[1], ALUMNE[2], ALUMNE[3]];
    if (t > mou) {
      seguit(t, [[0, '43-alumnat-pregunta'], [respon[0], '44-alumnat-tria-1'], [respon[1], '44-alumnat-tria-2'], [respon[2], '44-alumnat-tria']], seu, [120, 75, 1040, 585], { rad: 20 });
      const punt = (k) => { const [x, y, w, h] = situa(CAIXES[`tria-${k}`], seu, [120, 75, 1040, 585]); return [x + w * 0.6, y + h * 0.6]; };
      punter(t, [[mou + 0.45, 1500, 1000], ...respon.map((r, k) => [r, ...punt(k + 1), true])]);
    }
  }
  if (t > torns && t < falta + 0.5) {
    const [dx, dy] = llisca(t, [torns + 0.05, falta], [-1300, 0]);
    const marc = [70 + dx, 110 + dy, 1240, 697.5];
    pantalla('34-per-torns', marc, [0, 0, 1280, 720]);
    ressalta(t, mot(5, 2, 'internet') - 0.4, falta - 0.1, 'sense-xarxa', marc, [0, 0, 1280, 720], { marge: 8, gruix: 6 });
  }
  if (t > paper && t < falta + 0.5) {
    const [dx, dy] = llisca(t, [paper, falta], [0, 1200]);
    const [w, h] = midaImatge('36-full-de-paper');
    const am = 830;
    c.save();
    c.translate(1420 + dx, 190 + dy);
    c.rotate(0.05);
    pantalla('36-full-de-paper', [-am / 2, 0, am, (am * h) / w], [0, 0, w, h], { rad: 6, base: w });
    c.restore();
  }
  if (t > falta) {
    const [dx, dy] = llisca(t, [falta + 0.05, b + 9], [0, 1100]);
    const marc = [GRAN[0] + dx, GRAN[1] + dy, GRAN[2], GRAN[3]];
    const zona = enquadra(t, [[0, [0, 0, 1280, 720]], [mot(5, 3, 'falta') - 0.45, zonaFinal, 0.9]]);
    /* La finestra es fon i en queden els noms, que ja són al mateix lloc. */
    pantalla('33-sala-en-falta-un', marc, zona, { alfa: 1 - tram(t, b, 0.24) });
    ressalta(t, mot(5, 3, 'algú') - 0.2, b - 0.35, 'falta', marc, zona, { rad: 40 });
  }
}

/* El panell de la dreta: la lectura i, en tocar algú, la seva fitxa. */
const PANELL = [1296, 112, 590, 940];
function panell(t) {
  const [a, b] = [ini(6, 7) - 0.25, comenca(8) - 0.05];
  if (t < a || t > b + 0.45) return;
  const [dx] = llisca(t, [a, b], [720, 0]);
  const [x, y, w, h] = [PANELL[0] + dx, PANELL[1], PANELL[2], PANELL[3]];
  c.fillStyle = PAGINA;
  c.save();
  ombra(0, 50, 0.16);
  caixa(x - 38, 106, 800, H, 30);
  c.fill();
  c.restore();
  const canvia = tram(t, TOCA + 0.12, 0.3);
  const aw = sencera('6z-lectura-sencera')[2];
  const vist = (h * aw) / w;
  const [b1, b2, b3] = [1, 2, 3].map(k => CAIXES[`bloc-${k}`]);
  const zona = enquadra(t, [[0, [0, 228, aw, vist]], [mot(6, 8, 'relacions') - 0.4, [0, b2[1] - 90, aw, vist], 0.7], [mot(6, 8, 'punts') - 0.5, [0, b3[1] + b3[3] + 26 - vist, aw, vist], 0.7]]);
  const marc = [x, y, w, h];
  if (canvia < 1) {
    pantalla('6z-lectura-sencera', marc, zona, { base: aw, alfa: 1 - canvia, ombrejat: false, vora: null, rad: 0 });
    for (const [q, d] of [[y, 1], [y + h, -1]]) {
      const g = c.createLinearGradient(0, q, 0, q + 34 * d);
      g.addColorStop(0, PAGINA);
      g.addColorStop(1, 'rgba(245,242,250,0)');
      c.fillStyle = g;
      c.fillRect(x - 10, d > 0 ? q : q - 34, w + 20, 34);
    }
    const passos = [[mot(6, 7, 'convé') - 0.2, b1], [mot(6, 8, 'relacions') - 0.05, b2], [mot(6, 8, 'punts') - 0.05, b3]];
    passos.forEach(([t0, q], k) => {
      const fins = passos[k + 1]?.[0] ?? TOCA - 0.25;
      if (t < t0 || t > fins + 0.2) return;
      const [bx, by, bw, bh] = situa(q, marc, zona);
      const dalt = Math.max(by, y + 12);
      const baix = Math.min(by + bh, y + h - 12);
      banda([bx, dalt, bw, baix - dalt], tram(t, t0, 0.6), { alfa: 1 - tram(t, fins, 0.2), marge: 9 });
    });
  }
  if (canvia > 0) {
    const z = sencera('fitxa-vera');
    const f = [x, y + 10, w, (w * z[3]) / z[2]];
    pantalla('fitxa-vera', f, z, { base: z[2], alfa: canvia, ombrejat: false, vora: null, rad: 0 });
    ressalta(t, mot(7, 2, 'triat') - 0.4, ini(7, 3) - 0.1, 'fitxa-xifres', f, z, { marge: 16 });
    const [qx, qy, qw, qh] = CAIXES['fitxa-qualitats'];
    if (t > SET - 0.1 && t < ini(7, 4) + 0.15) banda(situa([qx, qy - 24, qw, qh + 24], f, z), tram(t, SET - 0.1, 0.65), { alfa: 1 - tram(t, ini(7, 4) - 0.1, 0.22), marge: 9 });
    /* El consell surt de la fitxa i es fa gran: és el que el docent s'endú d'aquí. */
    lupa(t, ini(7, 4) - 0.35, b, 'fitxa-vera', CAIXES['fitxa-consell'], f, z, [210, 330, 960], z[2]);
  }
}

/* Un tros de pantalla que surt del seu lloc i es fa gran, perquè es pugui llegir. «gran»: on va i amb quina amplada. */
function lupa(t, surt, fins, nom, q, marc, zona, [gx, gy, gw], base) {
  if (t < surt) return;
  const u = vaive(tram(t, surt, 0.6));
  const alfa = 1 - tram(t, fins, 0.25);
  const lloc = situa(q, marc, zona).map((v, k) => mescla(v, [gx, gy, gw, (gw * q[3]) / q[2]][k], u));
  pantalla(nom, lloc, q, { base, rad: 20 + 14 * u, ombrejat: u > 0, vora: null, alfa });
  banda(lloc, tram(t, surt + 0.25, 0.65), { alfa, marge: 6, rad: 34 });
}

/* Els botons i les comprovacions de sota el plànol. */
function sotaPlanol(t) {
  const fins = comenca(9) + 0.05;
  const text = [['Qui ha triat té a prop algú de la seva tria', mot(8, 2, 'prop') - 0.1], ['No consta cap rebuig entre veïns', mot(8, 2, 'rebuig') - 0.2]];
  const w = text.map(([q]) => ample(q, 31) + 52);
  let x = (W - w[0] - w[1] - 60) / 2;
  text.forEach(([q, t0], k) => {
    const u = tram(t, t0, 0.4) * (1 - tram(t, fins, 0.25));
    amb(u, () => {
      dibuixaIcona('fet', x + 18, 966, 40 * Math.max(0.01, elastic(tram(t, t0, 0.6))), VERD, 3);
      escriu(q, x + 50, 977, { mida: 31, fons: VERD, alinea: 'left' });
    });
    x += w[k] + 60;
  });
  const a = ini(8, 3) - 0.05;
  const clic = mot(8, 3, 'altra') + 0.05;
  const alfa = present(t, a, CANVIA + 0.1, 0.25);
  if (alfa > 0) {
    const prem = Math.sin(Math.PI * tram(t, clic, 0.25)) * 0.05;
    amb(alfa, () => {
      c.translate(W / 2, 1026);
      c.scale(1 - prem, 1 - prem);
      caixa(-190, -33, 380, 66, 18);
      ombra(6, 20, 0.2);
      c.fillStyle = '#e4d9f6';
      c.fill();
      c.shadowColor = 'transparent';
      dibuixaIcona('barreja', -148, 0, 34, TINTA, 2.2);
      escriu('Una altra proposta', 24, 11, { mida: 31 });
    });
    punter(t, [[a, 1360, 1060], [clic, 1090, 1030, true]]);
  }
  if (t > CANVIA - 0.65) punter(t, [[CANVIA - 0.6, 1090, 1030], ...CANVI.map((i, k) => [TOCS[k], POSA.altres.gent[i].x + 40, POSA.altres.gent[i].y + 14, true])]);
}

/* El mes que es mira, a l'escena de la comparació. */
function mesos(t) {
  /* El rètol se'n va quan la càmera s'allunya: si no, taparia algú. */
  const [a, m, b] = [comenca(9) + 0.3, mot(9, 3, 'maig') - 0.15, Math.min(comenca(10), fi(9, 3) + 0.25)];
  const alfa = present(t, a, b + 0.3, 0.3);
  if (alfa <= 0) return;
  amb(alfa, () => {
    /* Al maig, la cantonada s'aclareix perquè el mes no quedi damunt de ningú. */
    amb(present(t, m + 0.3, b + 0.3, 0.5), () => {
      const g = c.createRadialGradient(150, 60, 160, 150, 60, 560);
      g.addColorStop(0, 'rgba(255,255,255,.97)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 800, 700);
    });
    caixa(70, 56, 330, 104, 28);
    ombra(8, 26, 0.18);
    c.fillStyle = TINTA;
    c.fill();
    c.shadowColor = 'transparent';
    c.save();
    caixa(70, 56, 330, 104, 28);
    c.clip();
    const u = elastic(tram(t, m, 0.6));
    escriu('Gener', 235, 130 - u * 120, { mida: 66, pes: 700, lletra: TITOL, fons: '#fff' });
    escriu('Maig', 235, 250 - u * 120, { mida: 66, pes: 700, lletra: TITOL, fons: AMBRE });
    c.restore();
  });
}

function emporta(t) {
  const [a, b] = [comenca(10), comenca(11)];
  if (t < a || t > b + 0.4) return;
  const queden = ini(10, 2) - 0.25;
  const cau = vaive(tram(t, queden, 0.55));
  /* Un paper que arriba i es queda damunt la taula. «gran»: d'on ve, si primer s'ha vist de prop. */
  const full = (nom, t0, x, y, w, gir, { zona, base, gran } = {}) => {
    if (t < t0 || cau >= 1) return;
    const u = gran ? vaive(tram(t, t0, 0.6)) : entra(tram(t, t0, 0.55));
    const [im, alt] = midaImatge(nom);
    const [x0, y0, w0] = gran ?? [mescla(960, x, 0.2), 1300, w];
    const am = mescla(w0, w, u);
    const h = (am * (zona ? zona[3] / zona[2] : alt / im));
    c.save();
    c.translate(mescla(mescla(x0, x, u), 960, cau), mescla(mescla(y0, y, u), 640, cau));
    c.rotate(gir * u);
    const s = 1 - cau * 0.85;
    c.scale(s, s);
    c.globalAlpha *= 1 - cau ** 3;
    pantalla(nom, [-am / 2, -h / 2, am, h], zona ?? [0, 0, im, alt], { rad: 8, base: base ?? im });
    c.restore();
  };
  const [informe, imatges, calcul] = [mot(10, 1, "l'informe") - 0.45, mot(10, 1, 'imatges') - 0.4, mot(10, 1, 'càlcul') - 0.55];
  [['95-informe-05', 250, 590, -0.13], ['95-informe-03', 410, 560, -0.075], ['95-informe-02', 580, 548, -0.02]].forEach(([n, x, y, g], k) => full(n, imatges - 0.1 + k * 0.08, x, y, 560, g));
  /* La primera pàgina de l'informe es veu de prop i després va amb les altres. */
  const [im, alt] = midaImatge('95-informe-01');
  const prop = [960, 70 + (1300 * alt) / im / 2, 1300];
  if (t < imatges) {
    const u = entra(tram(t, informe, 0.55));
    if (u > 0) pantalla('95-informe-01', [prop[0] - prop[2] / 2, 70 + (1 - u) * 1100, prop[2], (prop[2] * alt) / im], [0, 0, im, alt], { rad: 12, base: im });
  } else full('95-informe-01', imatges, 760, 556, 560, 0.035, { gran: prop });
  full('92-imatge-grups', imatges + 0.15, 1330, 300, 700, 0.05);
  full('91-imatge-diana', imatges + 0.29, 1420, 470, 700, -0.03);
  full('96-full-de-calcul', calcul, 1330, 790, 900, 0.02, { zona: [0, 0, 1280, 640], base: 1280 });
  if (t > queden) {
    const marc = [GRAN[0], GRAN[1] + (1 - entra(tram(t, queden + 0.1, 0.55))) * 1100, GRAN[2], GRAN[3]];
    const tot = [0, 0, 1280, 720];
    pantalla('34-per-torns', marc, tot, { alfa: 1 - tram(t, b, 0.3) });
    const [x, y, w, h] = CAIXES.copia;
    lupa(t, mot(10, 2, 'queden') - 0.1, b, '34-per-torns', [x - 30, y - 6, w + 44, h + 11], marc, tot, [330, 608, 1010], 1280);
  }
}

const S_LOGO = 'M50 18C46.5 5.5 14.5 4.5 14.5 20.5S49.5 31 49.5 43.5 17.5 58.5 14 46';
const mesuraS = document.createElementNS('http://www.w3.org/2000/svg', 'path');
mesuraS.setAttribute('d', S_LOGO);
const LLARG = mesuraS.getTotalLength();
const LLENGUES = ['Català', 'Castellano', 'Euskara', 'Galego', 'English', 'Français', 'Italiano', 'Português'];
function tancament(t) {
  const a = ini(11, 3) + 0.2;
  if (t < a) return;
  const u = entra(tram(t, a, 0.7));
  c.save();
  c.translate(LOGO.x, LOGO.y);
  c.scale(LOGO.k, LOGO.k);
  c.translate(-32, -32);
  c.lineWidth = 11.5;
  c.lineCap = 'round';
  c.strokeStyle = VIOLETA;
  c.setLineDash([LLARG * u, LLARG * 2]);
  c.stroke(new Path2D(S_LOGO));
  c.setLineDash([]);
  for (const [x, y] of [[51.5, 17], [12.5, 47]]) {
    c.beginPath();
    c.arc(x, y, 13.6, 0, 7);
    c.fillStyle = '#fff';
    c.fill();
    c.beginPath();
    c.arc(x, y, 11, 0, 7);
    c.fillStyle = AMBRE;
    c.fill();
  }
  c.restore();
  const puja = (t0, fes) => { const v = entra(tram(t, t0, 0.5)); amb(v, () => { c.translate(0, (1 - v) * 30); fes(); }); };
  puja(a + 0.35, () => escriu('Sociograma', 960, 636, { mida: 128, pes: 800, lletra: TITOL }));
  puja(mot(11, 3, 'gratuïta') + 0.1, () => escriu('Gratuïta i sense instal·lar res', 960, 712, { mida: 40, pes: 600, fons: TINTA2 }));
  const t8 = mot(11, 3, 'vuit') - 0.2;
  const amples = LLENGUES.map(l => ample(l, 29) + 44);
  let x = (W - amples.reduce((p, q) => p + q, 0) - 7 * 12) / 2;
  LLENGUES.forEach((l, k) => {
    const v = elastic(tram(t, t8 + k * 0.09, 0.55));
    if (v > 0) {
      c.save();
      c.translate(x + amples[k] / 2, 786);
      c.scale(v, v);
      caixa(-amples[k] / 2, -27, amples[k], 54, 27);
      c.fillStyle = LILA;
      c.fill();
      escriu(l, 0, 10, { mida: 29, fons: TINTA });
      c.restore();
    }
    x += amples[k] + 12;
  });
  puja(ini(11, 4) - 0.15, () => {
    const w = ample('ja.cat/sociograma', 78, 800, TITOL) + 110;
    caixa(960 - w / 2, 862, w, 124, 34);
    ombra(10, 34, 0.3);
    c.fillStyle = TINTA;
    c.fill();
    c.shadowColor = 'transparent';
    escriu('ja.cat/sociograma', 960, 950, { mida: 78, pes: 800, lletra: TITOL, fons: '#fff' });
  });
  puja(fi(11, 4) + 0.3, () => escriu('Aplicació creada per Felip Sarroca amb assistència de la IA · Codi AGPLv3 · Continguts CC BY-NC-SA 4.0', 960, 1042, { mida: 23, pes: 500, fons: TINTA2 }));
}

/* ---------- fotograma ---------- */

const CAPTURES = {
  4: ['20-prepara-comenca', '21-llista-enganxada', '22-questionari-recomanat'],
  5: ['31-sala-oberta', '32-sala-05', '32-sala-09', '32-sala-a-mig-respondre', '32-sala-20', '33-sala-en-falta-un', '34-per-torns', '36-full-de-paper', '43-alumnat-pregunta', '44-alumnat-tria-1', '44-alumnat-tria-2', '44-alumnat-tria'],
  6: ['6z-lectura-sencera', 'fitxa-vera'],
  7: ['6z-lectura-sencera', 'fitxa-vera'],
  10: ['95-informe-01', '95-informe-02', '95-informe-03', '95-informe-05', '91-imatge-diana', '92-imatge-grups', '96-full-de-calcul', '34-per-torns']
};
const calen = (t) => [...new Set([t - 0.6, t].flatMap(q => CAPTURES[escena(q)] ?? []))];

function rotol(t) {
  amb(present(t, 0.6, ini(11, 3) - 0.3, 0.3) * 0.95, () => {
    const w = ample('Classe inventada', 24) + 36;
    caixa(28, 1024, w, 40, 12);
    c.fillStyle = 'rgba(255,255,255,.86)';
    c.fill();
    escriu('Classe inventada', 46, 1052, { mida: 24, fons: TINTA2, alinea: 'left' });
  });
}

function subtitol(t) {
  const f = temps.escenes.flatMap(e => e.frases).find(q => t >= q.sub[0] && t < q.sub[1]);
  if (f) escriu(f.text, W / 2, 1046, { mida: Math.min(46, (46 * 1780) / ample(f.text, 46)), fons: '#fff' });
}

function dibuixa(t) {
  const v = veu(t);
  c.fillStyle = color(PAGINA, '#ffffff', v);
  c.fillRect(0, 0, W, H);
  mon(t);
  mesos(t);
  aMa(t);
  tresPassos(t);
  prepara(t);
  recull(t);
  panell(t);
  barra(t);
  const e = escena(t);
  if (e === 8 || e === 9) sotaPlanol(t);
  if (e === 7) {
    const [cx, cy, z] = camera(t);
    const p = POSA.diana.gent[VERA];
    const [x, y] = [(p.x - cx) * z + W / 2, (p.y - cy) * z + H / 2];
    punter(t, [[comenca(7) + 0.05, x + 260, y + 420], [TOCA, x + 6, y + 6, true]]);
  }
  emporta(t);
  if (e === 11) tancament(t);
  rotol(t);
}

async function pinta(t, { subtitols = false, aviat = [] } = {}) {
  await obre(calen(t), aviat);
  const k = llenc.width / W;
  c.setTransform(k, 0, 0, k, 0, 0);
  c.globalAlpha = 1;
  c.clearRect(0, 0, W, H);
  c.save();
  if (subtitols) {
    /* El dibuix s'encongeix una mica i els subtítols tenen la seva franja: no tapen mai res. */
    c.fillStyle = TINTA;
    c.fillRect(0, 0, W, H);
    c.save();
    c.beginPath();
    c.rect(96, 0, 1728, 972);
    c.clip();
    c.translate(96, 0);
    c.scale(0.9, 0.9);
    dibuixa(t);
    c.restore();
    subtitol(t);
  } else dibuixa(t);
  c.restore();
}

/* ---------- sons ---------- */

/* Què ha de sonar i quan, per a la mescla. */
const SONS = [
  ...POSES.slice(1).filter(p => p.dur > 0.2).map(p => ({ t: p.t, so: 'vol', dur: p.dur + p.escalona })),
  ...MIRA.flatMap(([t, , q]) => q.map((_, k) => ({ t: t + k * 0.16, so: 'goma' }))),
  ...PAUSA.map((t, k) => ({ t, so: 'pinca', to: k })),
  { t: TOCA, so: 'toc' }, { t: ini(11, 3) + 0.2, so: 'logo' }
].sort((a, b) => a.t - b.t);

/* Què convé repassar quan arriba la veu de debò: el que no tindria temps d'entendre's. */
const AVISOS = POSES.flatMap((p, k) => {
  const hi = (POSES[k + 1]?.t ?? DURADA) - p.t - p.dur - p.escalona - (p.posa.gomes.size ? 0.3 : 0);
  return hi < (p.quiet ?? 0) ? [`Avís: ${p.nom} només es veuen acabats ${Math.max(0, hi).toFixed(1)} s (n'hi convenen ${p.quiet}). Cal una pausa més llarga a la veu.`] : [];
});
if (PAUSA[2] < mot(9, 3, 'tres') - 0.05 || PAUSA[2] - PAUSA[0] < 0.7) AVISOS.push('Avís: la pausa de l’escena 9, abans de «tres persones», és massa curta per a les tres gomes.');

window.animacio = { pinta, durada: DURADA, avisos: AVISOS, escenes: temps.escenes.map((e, k) => ({ ini: comenca(k + 1), text: e.frases.map(f => f.text).join(' ') })), sons: SONS, provisional: temps.provisional };

/* Per mirar-ho al navegador, amb ?mira. */
if (location.search.includes('mira')) {
  const f = document.querySelector('form');
  const [boto, barraT, surt, sub] = ['button', '[type=range]', 'output', '[type=checkbox]'].map(q => f.querySelector(q));
  f.hidden = false;
  barraT.max = DURADA;
  let [t, corre, abans] = [0, false, 0];
  /* Es dibuixa a la mida que es veu, perquè vagi fluid, i les captures de l'escena següent s'obren abans d'hora. */
  const ajusta = () => { const k = Math.min(1, Math.max(0.5, (llenc.clientWidth * Math.min(devicePixelRatio, 1.5)) / W)); llenc.width = Math.round(W * k); llenc.height = Math.round(H * k); };
  const mostra = async () => { barraT.value = t; surt.textContent = `${t.toFixed(1)} s`; await pinta(t, { subtitols: sub.checked, aviat: CAPTURES[escena(t) + 1] }); };
  const volta = async (ara) => {
    if (!corre) return;
    t = Math.min(DURADA, t + Math.min(0.2, (ara - abans) / 1000));
    abans = ara;
    await mostra();
    if (t >= DURADA) { corre = false; boto.textContent = 'Mira'; }
    requestAnimationFrame(volta);
  };
  boto.onclick = () => { corre = !corre; boto.textContent = corre ? 'Atura' : 'Mira'; if (corre) { if (t >= DURADA) t = 0; abans = performance.now(); requestAnimationFrame(volta); } };
  barraT.oninput = () => { t = Number(barraT.value); if (!corre) mostra(); };
  sub.onchange = () => mostra();
  addEventListener('resize', () => { ajusta(); if (!corre) mostra(); });
  ajusta();
  mostra();
}
