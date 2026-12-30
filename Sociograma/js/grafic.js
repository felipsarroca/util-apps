/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Dibuix del sociograma en SVG. Tot són atributs (no classes) perquè la imatge exportada sigui idèntica. */
import { espai, diana, xarxa, mapa, radi, corba, esquiva } from './disposicio.js';
import { AMBITS, abreuja, esPotLlegir, perVeure } from './domini.js';
import { llistaDe, tr, trn } from './idioma.js';
import { pocMoviment } from './ui.js';

export const C = {
  tinta: '#2b1b3d', tinta2: '#6b5f7b', suau: '#857996', paper: '#ffffff',
  academic: '#2458c5', amistat: '#c27000', rebuig: '#b3203a',
  anells: ['#d6c9ee', '#e3daf4', '#ede7f8', '#f6f3fc'],
  anellsNeg: ['#f3c6ce', '#f7d8dd', '#fae6e9', '#fdf3f5'],
  taca: '#ece5f7'
};
const LLETRA = 'Figtree, system-ui, "Segoe UI", sans-serif';
const TITOL = '"Bricolage Grotesque", Figtree, system-ui, sans-serif';
const NS = 'http://www.w3.org/2000/svg';

export function s(tipus, attrs = {}, ...fills) {
  const el = document.createElementNS(NS, tipus);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null && v !== false) el.setAttribute(k, v);
  fills.flat(Infinity).forEach(f => { if (f !== null && f !== undefined && f !== false) el.append(f instanceof Node ? f : document.createTextNode(String(f))); });
  return el;
}

const text = (x, y, t, a = {}) => s('text', { x, y, 'font-family': LLETRA, 'font-size': 13, fill: C.tinta, 'text-anchor': 'middle', ...a }, t);
const f1 = (n) => Math.round(n * 10) / 10;

/* ---------- línies ---------- */

/* Quan un àmbit té diverses preguntes, la goma és més gruixuda com més vegades es trien dues persones (el nombre més
   baix dels dos): una vegada més sempre s'ha de veure, siguin dues o dotze. */
export const quantesPreguntes = (R, { ambit, signe }) => (signe === 'neg' ? 1 : Math.max(1, ...['academic', 'amistat'].filter(a => ambit === 'tot' || ambit === a).map(a => R[a].preguntes.pos.length)));
export const gruix = (g, preguntes) => (!g.mutu ? 1.7 : preguntes < 2 ? 3.2 : 2.4 + (g.forca - 1) * Math.min(1.6, 3.2 / (preguntes - 1)));

/* Cada àmbit és una goma: blava per treballar, ambre per amistat. Si n'hi ha dues, van de costat. */
export function gomes(R, vista) {
  const surt = [];
  const n = R.tot.n;
  const mira = (m, tipus, color, desp) => {
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const ab = m[a][b] > 0;
        const ba = m[b][a] > 0;
        if (!ab && !ba) continue;
        if (ab && ba) surt.push({ a, b, mutu: true, tipus, color, desp, forca: Math.min(m[a][b], m[b][a]) });
        else surt.push({ a: ab ? a : b, b: ab ? b : a, mutu: false, tipus, color, desp });
      }
    }
  };
  if (vista.signe === 'neg') mira(R[vista.ambit].neg.m, 'neg', C.rebuig, 0);
  else {
    const tots = vista.ambit === 'tot';
    const aparta = tots ? (quantesPreguntes(R, vista) > 1 ? 3.4 : 2.6) : 0;
    if ((tots || vista.ambit === 'academic') && R.academic.hiHaPos) mira(R.academic.pos.m, 'academic', C.academic, -aparta);
    if ((tots || vista.ambit === 'amistat') && R.amistat.hiHaPos) mira(R.amistat.pos.m, 'amistat', C.amistat, aparta);
  }
  return surt;
}

/* El traç d'una goma i, si només és d'un costat, la punta de la fletxa. */
function tracat(p, q, rp, rq, g) {
  const { ini, c, fi } = corba(p, q, rp + 2, rq + (g.mutu ? 2 : 8), { sentit: g.a < g.b ? 1 : -1, volta: g.volta, desp: g.desp });
  const a = Math.atan2(fi.y - c.y, fi.x - c.x);
  const t = g.tipus === 'neg' ? 6 : 7;
  const punta = { x: fi.x + Math.cos(a) * 6, y: fi.y + Math.sin(a) * 6 };
  const ala = (k) => `${f1(punta.x - Math.cos(a + k) * t * 1.35)},${f1(punta.y - Math.sin(a + k) * t * 1.35)}`;
  return {
    d: `M${f1(ini.x)},${f1(ini.y)}Q${f1(c.x)},${f1(c.y)} ${f1(fi.x)},${f1(fi.y)}`,
    fletxa: `M${f1(punta.x)},${f1(punta.y)}L${ala(0.42)}L${ala(-0.42)}Z`
  };
}

/* ---------- fons de cada vista ---------- */

const quantes = (n, neg) => (neg ? trn(n, '{n} rebuig', '{n} rebuigs') : trn(n, '{n} elecció', '{n} eleccions'));
const textFranja = (f, neg) => (f.de === f.a ? quantes(f.de, neg) : neg ? tr('{de}–{a} rebuigs', f) : tr('{de}–{a} eleccions', f));

function fonsDiana(l, signe) {
  const g = s('g');
  const colors = signe === 'neg' ? C.anellsNeg : C.anells;
  [...l.anells].reverse().forEach((a, k, tots) => {
    const i = tots.length - 1 - k;
    g.append(s('ellipse', { cx: l.cx, cy: l.cy, rx: f1(a.rx), ry: f1(a.ry), fill: colors[Math.min(3, i + (4 - tots.length))], stroke: '#fff', 'stroke-width': 2.5 }));
  });
  return g;
}

/* Les etiquetes dels anells van per sobre de les línies, amb un halo del color de l'anell. */
function etiquetesDiana(l, signe) {
  const colors = signe === 'neg' ? C.anellsNeg : C.anells;
  return s('g', { 'pointer-events': 'none' }, l.anells.map((a, k) => text(l.cx, f1(l.cy - a.ry + 16), textFranja(a, signe === 'neg'), {
    'font-size': 11.5, 'font-weight': 600, fill: signe === 'neg' ? '#8a2a3b' : '#6f5a92',
    stroke: colors[Math.min(3, k + (4 - l.anells.length))], 'stroke-width': 5, 'stroke-linejoin': 'round', 'paint-order': 'stroke'
  })));
}

function fonsGrups(l) {
  const g = s('g');
  l.taques.forEach(t => {
    const d = `M${t.punts.map(p => `${f1(p.x)},${f1(p.y)}`).join('L')}Z`;
    g.append(
      /* Tall blanc: si dos grups es toquen, es veu que són dos. */
      s('path', { d, fill: C.paper, stroke: C.paper, 'stroke-width': t.tancat ? 38 : 33, 'stroke-linejoin': 'round' }),
      /* Un grup tancat porta una tanca: la mateixa taca, una mica més gran, per sota. */
      t.tancat && s('path', { d, fill: C.tinta, stroke: C.tinta, 'stroke-width': 31, 'stroke-linejoin': 'round' }),
      s('path', { d, fill: C.taca, stroke: C.taca, 'stroke-width': 26, 'stroke-linejoin': 'round' })
    );
  });
  return g;
}

function fonsMapa(l, textos) {
  const { x0, y0, x1, y1 } = l.caixa;
  const g = s('g');
  const franja = (b) => (b.de === b.a ? b.de : `${b.de}–${b.a}`);
  l.cols.forEach((c, x) => {
    l.files.forEach((f, y) => {
      const to = !textos.comunes ? (y ? C.anellsNeg[4 - Math.min(4, y)] : C.anells[3]) : x === y ? (x ? C.anells[2] : C.anells[3]) : x > y ? '#e8eefc' : '#fdf2de';
      g.append(s('rect', { x: f1(c.x0 + 1.5), y: f1(f.y0 + 1.5), width: f1(c.x1 - c.x0 - 3), height: f1(f.y1 - f.y0 - 3), rx: 9, fill: to }));
    });
    g.append(text(f1((c.x0 + c.x1) / 2), y1 + 16, franja(c), { 'font-size': 13, 'font-weight': 600, fill: C.tinta2 }));
  });
  l.files.forEach(f => g.append(text(x0 - 8, f1((f.y0 + f.y1) / 2 + 4.5), franja(f), { 'font-size': 13, 'font-weight': 600, fill: C.tinta2, 'text-anchor': 'end' })));
  [[x1 - 4, y0 - 10, 'end', textos.dd], [x0 + 4, y0 - 10, 'start', textos.ed], [x1 - 4, y1 + 38, 'end', textos.db], [x0 + 4, y1 + 38, 'start', textos.eb]]
    .forEach(([x, y, a, t]) => g.append(text(x, y, t, { 'text-anchor': a, 'font-size': 13.5, 'font-weight': 700, fill: '#7d6d97' })));
  g.append(
    text((x0 + x1) / 2, y1 + 38, `${textos.x} →`, { 'font-size': 13.5, 'font-weight': 600, fill: textos.colorX }),
    text(0, 0, `${textos.y} →`, { 'font-size': 13.5, 'font-weight': 600, fill: textos.colorY, transform: `translate(${x0 - 50},${(y0 + y1) / 2}) rotate(-90)` })
  );
  return g;
}

/* ---------- persones ---------- */

function persona(p, l, vista, R, nom, curt) {
  const res = R[vista.ambit];
  const neg = vista.signe === 'neg';
  const petit = l.vista === 'mapa';
  const valor = neg ? p.rebuigs : p.rebudes;
  const max = neg ? res.maxNeg : res.maxPos;
  const r = petit ? 12 : radi(valor, max);
  /* Amb poques respostes hi surt el recompte, però ningú no hi destaca: encara no es pot dir què és «molt». */
  const llegible = esPotLlegir(res);
  const destacat = llegible && (neg ? p.altNeg : p.altPos);
  const color = neg ? C.rebuig : C.tinta;
  const g = s('g', { 'data-i': p.i, tabindex: 0, role: 'button', 'aria-label': `${nom}: ${quantes(valor, neg)}` });
  if (!neg && p.altNeg && llegible) g.append(s('circle', { r: f1(r + 4), fill: '#fff', stroke: C.rebuig, 'stroke-width': 3 }));
  g.append(
    s('circle', {
      r: f1(r), fill: destacat ? color : C.paper, stroke: p.respost ? color : C.suau,
      'stroke-width': valor === 0 && !neg ? 3.4 : 2, 'stroke-dasharray': p.respost ? null : '4 3.5'
    }),
    text(0, f1(r * 0.34), valor, { 'font-family': TITOL, 'font-size': f1(Math.max(12, r * 0.98)), 'font-weight': 700, fill: destacat ? '#fff' : color })
  );
  g.append(text(0, f1(r + 14), curt, {
    'font-size': 12.5, 'font-weight': 600, fill: p.respost ? C.tinta : C.tinta2, stroke: '#fff', 'stroke-width': 3.4, 'stroke-opacity': 0.86, 'stroke-linejoin': 'round', 'paint-order': 'stroke'
  }));
  if (vista.canvis) {
    const c = vista.canvis.get(p.i);
    if (c && c.dif) {
      const amunt = c.dif > 0;
      const t = `${amunt ? '+' : '−'}${Math.abs(c.dif)}`;
      const w = 12 + t.length * 7;
      g.append(
        s('rect', { x: f1(r * 0.55), y: f1(-r - 9), width: w, height: 17, rx: 8.5, fill: amunt ? '#1b7f5c' : C.tinta2, stroke: '#fff', 'stroke-width': 1.5 }),
        text(f1(r * 0.55 + w / 2), f1(-r + 3.6), t, { 'font-size': 11.5, 'font-weight': 700, fill: '#fff' })
      );
    }
  }
  return { g, r };
}

/* ---------- llegenda ---------- */

/* Només hi surt el que es veu al dibuix. Cada element: { dib, w, t }.
   «viu» és la pantalla: en tocar algú hi surten també les fletxes. */
export function elementsLlegenda(R, vista) {
  const surt = [];
  const afegeix = (w, t, ...dib) => surt.push({ dib: s('g', {}, dib), w, t });
  const linia = (color, dash) => s('path', { d: 'M1,0H25', stroke: color, 'stroke-width': 3.4, 'stroke-linecap': 'round', 'stroke-dasharray': dash, fill: 'none' });
  const fletxa = (color, dash) => [s('path', { d: 'M1,0H18', stroke: color, 'stroke-width': 1.8, 'stroke-dasharray': dash, fill: 'none' }), s('path', { d: 'M27,0L17,-4.5V4.5Z', fill: color })];
  const cercle = (a) => s('circle', { cx: 9, cy: 0, r: 7.5, fill: '#fff', stroke: C.tinta, 'stroke-width': 2, ...a });
  const quadre = (fill, o = 1) => s('rect', { x: 1, y: -7.5, width: 15, height: 15, rx: 3, fill, 'fill-opacity': o });
  const ambNumero = (color, n) => [cercle({ stroke: color }), text(9, 4.2, n, { 'font-family': TITOL, 'font-size': 11.5, 'font-weight': 700, fill: color })];
  const res = R[vista.ambit];
  const treball = vista.ambit !== 'amistat' && R.academic.hiHaPos;
  const amistat = vista.ambit !== 'academic' && R.amistat.hiHaPos;
  const neg = vista.signe === 'neg';

  if (vista.tipus === 'matriu') {
    if (neg) {
      afegeix(17, tr('Rebuig mutu'), quadre(C.rebuig));
      afegeix(17, tr('Només d’un costat'), quadre(C.rebuig, 0.45));
      return surt;
    }
    if (treball) afegeix(17, tr('Per treballar'), quadre(C.academic));
    if (amistat) afegeix(17, tr('Per amistat'), quadre(C.amistat));
    if (treball && amistat) afegeix(17, tr('Per treballar i per amistat'), s('path', { d: 'M1,-7.5H16L1,7.5Z', fill: C.academic }), s('path', { d: 'M16,-7.5V7.5H1Z', fill: C.amistat }));
    afegeix(17, tr('Color suau: no és mutu'), quadre(treball ? C.academic : C.amistat, 0.42));
    return surt;
  }
  afegeix(18, neg ? tr('Rep 3 rebuigs') : tr('L’han triat 3 persones'), ...ambNumero(neg ? C.rebuig : C.tinta, 3));
  if (vista.tipus !== 'mapa') {
    if (neg) {
      afegeix(26, tr('Rebuig mutu'), linia(C.rebuig));
      afegeix(28, tr('Rebuig d’un sol costat'), ...fletxa(C.rebuig, '5 4'));
    } else {
      if (treball) afegeix(26, tr('Es trien per treballar'), linia(C.academic));
      if (amistat) afegeix(26, tr('Es trien per amistat'), linia(C.amistat));
      if (quantesPreguntes(R, vista) > 1) afegeix(26, tr('Més gruixuda: es trien més vegades'), s('path', { d: 'M1,-4H25', stroke: C.tinta2, 'stroke-width': 2.4, 'stroke-linecap': 'round' }), s('path', { d: 'M1,4H25', stroke: C.tinta2, 'stroke-width': 5.6, 'stroke-linecap': 'round' }));
      if (vista.linies === 'totes' || vista.viu) afegeix(28, tr('Només d’un costat'), ...fletxa(C.tinta2));
    }
  }
  const llegible = esPotLlegir(res);
  if (!neg && llegible && res.persones.some(p => p.altPos)) afegeix(18, tr('Moltes eleccions'), cercle({ fill: C.tinta }));
  if (llegible && res.persones.some(p => p.altNeg)) afegeix(18, tr('Molts rebuigs'), cercle(neg ? { fill: C.rebuig, stroke: C.rebuig } : { stroke: C.rebuig, 'stroke-width': 3 }));
  if (res.persones.some(p => !p.respost)) afegeix(18, tr('No ha respost'), cercle({ stroke: C.suau, 'stroke-dasharray': '4 3.5' }));
  if (vista.tipus === 'grups' && neg) afegeix(26, tr('Grups segons les eleccions'), s('rect', { x: 1.5, y: -7, width: 23, height: 14, rx: 7, fill: C.taca }));
  if (vista.canvis) afegeix(26, tr('Eleccions guanyades o perdudes'), s('rect', { x: 1, y: -8, width: 24, height: 16, rx: 8, fill: '#1b7f5c' }), text(13, 4, '+2', { 'font-size': 11, 'font-weight': 700, fill: '#fff' }));
  if (vista.tipus === 'grups' && vista.tancats) afegeix(26, tr('Grup tancat'), s('rect', { x: 1.5, y: -7, width: 23, height: 14, rx: 7, fill: C.taca, stroke: C.tinta, 'stroke-width': 2 }));
  return surt;
}

/* La mateixa llegenda en una sola línia, per a les imatges, o en les que calguin per no passar d'un ample. */
export function llegenda(R, vista, maxim = Infinity) {
  const g = s('g');
  let [x, y, ample] = [0, 0, 0];
  elementsLlegenda(R, vista).forEach(({ dib, w, t }) => {
    const seu = w + 7 + t.length * 6.5;
    if (x && x + seu > maxim) { x = 0; y += 22; }
    g.append(s('g', { transform: `translate(${f1(x)},${y})` }, dib, text(w + 7, 4.5, t, { 'text-anchor': 'start', 'font-size': 13, fill: C.tinta2 })));
    ample = Math.max(ample, x + seu);
    x += seu + 24;
  });
  return { g, ample, alt: y + 22 };
}

const textosMapa = (mapa) => (mapa === 'signes'
  ? { x: tr('Eleccions rebudes'), y: tr('Rebuigs rebuts'), dd: tr('Força eleccions i força rebuigs'), ed: tr('Més rebuigs que eleccions'), db: tr('Més eleccions que rebuigs'), eb: tr('Poques mencions'), colorX: C.tinta, colorY: C.rebuig }
  : { x: tr('Eleccions per treballar'), y: tr('Eleccions per amistat'), dd: tr('Moltes eleccions per a tot'), ed: tr('Més per amistat'), db: tr('Més per treballar'), eb: tr('Poques eleccions'), comunes: true, colorX: C.academic, colorY: '#8a5200' });

/* Què es mira en cada dibuix, en una frase. Surt a la pantalla i a l'informe. */
export function frase({ tipus, signe, mapa }) {
  const neg = signe === 'neg';
  if (tipus === 'grups') return tr('Cada taca és un grup de gent que es tria. El lloc que ocupa al dibuix no vol dir res.');
  if (tipus === 'mapa') return mapa === 'signes' ? tr('A la dreta, qui rep més eleccions; a dalt, qui rep més rebuigs.') : tr('A la dreta, qui rep més eleccions per treballar; a dalt, qui en rep més per amistat.');
  if (tipus === 'matriu') return neg ? tr('A cada fila, els rebuigs que fa cada persona; a cada columna, els que rep.') : tr('A cada fila, a qui ha triat cada persona; a cada columna, qui l’ha triat.');
  return neg ? tr('Com més al centre, més rebuigs rep. A fora, qui no en rep cap.') : tr('Com més al centre, més eleccions rep. A fora, qui no en rep cap.');
}

export const nomVista = (tipus) => ({ diana: tr('Diana'), grups: tr('Grups'), mapa: tr('Mapa'), matriu: tr('Taula'), equips: tr('Equips'), seients: tr('Seients') })[tipus];

/* De què és un dibuix: la vista, l'àmbit i què hi surt. Per al subtítol de les imatges, els peus de l'informe i els fitxers. */
export function descriuVista(R, { tipus, ambit, signe, linies, mapa }) {
  const neg = signe === 'neg';
  const signes = tipus === 'mapa' && mapa === 'signes';
  if (tipus === 'mapa' && !signes) return [nomVista(tipus), tr('Eleccions per treballar i per amistat')];
  const hiSon = Object.keys(AMBITS).filter(a => (ambit === 'tot' || ambit === a) && (signes ? R[a].hiHaPos || R[a].hiHaNeg : neg ? R[a].hiHaNeg : R[a].hiHaPos));
  return [
    nomVista(tipus),
    hiSon.length > 1 ? tr('Acadèmic i amistat') : AMBITS[hiSon[0] ?? 'academic'].nom,
    signes ? tr('Eleccions i rebuigs') : neg ? tr('Rebuigs') : tipus === 'matriu' ? tr('Eleccions') : linies === 'totes' ? tr('Totes les eleccions') : tr('Eleccions mútues')
  ];
}

/* Calcula on va cadascú. Es desa perquè canviar de vista sigui immediat. */
/* Les posicions calculades es guarden amb els resultats d'on surten: mai no passen d'un sociograma a un altre. */
const cau = new WeakMap();
export function disposa(R, grups, vista, W, H) {
  if (!cau.has(R)) cau.set(R, new Map());
  const fetes = cau.get(R);
  const k = [vista.tipus, vista.ambit, vista.tipus === 'diana' && vista.signe, vista.tipus === 'mapa' && vista.mapa, W, H].join('|');
  if (fetes.has(k)) return fetes.get(k);
  const res = R[vista.ambit];
  let l;
  if (vista.tipus === 'grups') l = xarxa(res, grups, { W, H });
  else if (vista.tipus === 'mapa') {
    const v = vista.mapa === 'signes'
      ? res.persones.map(p => ({ x: p.rebudes, y: p.rebuigs }))
      : R.tot.persones.map((_, i) => ({ x: R.academic.persones[i].rebudes, y: R.amistat.persones[i].rebudes }));
    l = mapa(res, v, { W, H, comunes: vista.mapa !== 'signes' });
  } else l = diana(res, grups, { W, H, camp: vista.signe === 'neg' ? 'rebuigs' : 'rebudes' });
  if (fetes.size > 40) fetes.clear();
  fetes.set(k, l);
  return l;
}

/* ---------- escena ---------- */

/* vista: { tipus, ambit, signe, linies, mapa, sel, canvis } */
export class Escena {
  constructor(tria) {
    this.svg = s('svg', { xmlns: NS, role: 'group', 'aria-label': tr('Sociograma') });
    this.capaFons = s('g');
    this.capaLinies = s('g', { fill: 'none' });
    this.capaTextos = s('g');
    this.capaGent = s('g');
    this.svg.append(this.capaFons, this.capaLinies, this.capaTextos, this.capaGent);
    this.pos = [];
    if (!tria) return;
    const qui = (e) => { const g = e.target.closest?.('[data-i]'); return g ? Number(g.dataset.i) : null; };
    this.svg.addEventListener('click', e => tria(qui(e)));
    this.svg.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      tria(qui(e));
    });
    this.svg.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') this.enfoca(qui(e)); });
    this.svg.addEventListener('pointerleave', () => this.enfoca(null));
  }

  /* noms: el que es veu (noms o números) · ordre: per recórrer-los amb el teclat. */
  pinta(R, grups, vista, W, H, { noms, ordre, anima = true } = {}) {
    cancelAnimationFrame(this.quadre);
    const res = R[vista.ambit];
    const l = disposa(R, grups, vista, W, H);
    Object.assign(this, { R, vista, l, res });
    this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const fons = vista.tipus === 'grups' ? fonsGrups(l) : vista.tipus === 'mapa' ? fonsMapa(l, textosMapa(vista.mapa)) : fonsDiana(l, vista.signe);
    this.capaFons.replaceChildren(fons);
    this.capaTextos.replaceChildren(...(l.anells && !vista.senseTextos ? [etiquetesDiana(l, vista.signe)] : []));

    this.gomes = vista.tipus === 'mapa' && vista.mapa === 'signes' ? [] : esquiva(gomes(R, vista), l);
    const preguntes = quantesPreguntes(R, vista);
    this.capaLinies.replaceChildren(...this.gomes.map(g => {
      g.el = s('path', {
        stroke: g.color, 'stroke-width': Math.round(gruix(g, preguntes) * 100) / 100, 'stroke-linecap': 'round',
        'stroke-dasharray': g.tipus === 'neg' && !g.mutu ? '6 5' : null
      });
      g.cap = g.mutu ? null : s('path', { fill: g.color });
      g.grup = s('g', {}, g.el, g.cap);
      return g.grup;
    }));

    const sencers = noms || res.persones.map(p => p.nom);
    const curts = abreuja(sencers);
    this.gent = res.persones.map(p => {
      const { g, r } = persona(p, l, vista, R, sencers[p.i], curts[p.i]);
      g.style.cursor = 'pointer';
      return { g, r, i: p.i };
    });
    this.capaGent.replaceChildren(...(ordre || this.gent.map(x => x.i)).map(i => this.gent[i].g));
    this.ilumina(vista.sel ?? null);

    const desti = l.pos;
    const origen = this.pos.length === desti.length ? this.pos : null;
    if (!anima || !origen || pocMoviment()) {
      this.posa(desti);
      return;
    }
    const inici = origen.map(p => ({ ...p }));
    const t0 = performance.now();
    const dura = 760;
    fons.setAttribute('opacity', 0);
    const pas = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / dura));
      const e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      fons.setAttribute('opacity', Math.min(1, k * 1.6));
      this.posa(desti.map((q, i) => ({ x: inici[i].x + (q.x - inici[i].x) * e, y: inici[i].y + (q.y - inici[i].y) * e })));
      if (k < 1) this.quadre = requestAnimationFrame(pas);
    };
    this.quadre = requestAnimationFrame(pas);
    /* En una pestanya en segon pla no hi ha animació: el resultat final s'assegura igualment. */
    clearTimeout(this.final);
    this.final = setTimeout(() => { if (this.l === l) { cancelAnimationFrame(this.quadre); fons.setAttribute('opacity', 1); this.posa(desti); } }, dura + 250);
  }

  posa(pos) {
    this.pos = pos;
    this.gent.forEach(x => x.g.setAttribute('transform', `translate(${f1(pos[x.i].x)},${f1(pos[x.i].y)})`));
    this.gomes.forEach(g => {
      const c = tracat(pos[g.a], pos[g.b], this.gent[g.a].r, this.gent[g.b].r, g);
      g.el.setAttribute('d', c.d);
      g.cap?.setAttribute('d', c.fletxa);
    });
  }

  enfoca(i) {
    if (!this.gomes) return;
    this.ilumina(i ?? this.vista.sel ?? null);
  }

  /* Ressalta algú i les seves relacions; sense ningú, manen les eleccions correspostes. */
  ilumina(i) {
    const { vista } = this;
    const grup = Array.isArray(vista.ressalta) && i === null ? new Set(vista.ressalta) : null;
    const veins = new Set();
    this.gomes.forEach(g => {
      let o;
      if (i !== null) {
        const seva = g.a === i || g.b === i;
        if (seva) veins.add(g.a === i ? g.b : g.a);
        o = seva ? 1 : 0.05;
      } else if (vista.tipus === 'mapa') o = 0;
      else if (grup) o = grup.has(g.a) && grup.has(g.b) ? 1 : grup.has(g.a) || grup.has(g.b) ? 0.35 : 0.06;
      else o = g.mutu ? 0.88 : vista.linies === 'totes' || vista.signe === 'neg' ? 0.42 : 0;
      g.grup.setAttribute('opacity', o);
    });
    this.gent.forEach(x => {
      const viu = i !== null ? x.i === i || veins.has(x.i) : !grup || grup.has(x.i);
      x.g.setAttribute('opacity', viu ? 1 : 0.28);
    });
  }
}

/* Dibuix fix, per a l'informe i les imatges. */
export function estatic(R, grups, vista, W, H, noms) {
  const e = new Escena(null);
  const k = espai(R.tot.persones.map(p => p.curt), W, H);
  e.pinta(R, grups, vista, Math.round(W * k), Math.round(H * k), { noms, anima: false });
  return e.svg;
}

/* ---------- matriu ---------- */

/* Per grups, pel nom («az») o de més a menys («mes»). */
export function ordreMatriu(res, grups, com, signe, ambNoms) {
  const tothom = perVeure(res, res.persones.map(p => p.i), ambNoms);
  const deMesAMenys = (l, camp) => [...l].sort((a, b) => res.persones[b][camp] - res.persones[a][camp]);
  if (com === 'mes') return deMesAMenys(tothom, signe === 'neg' ? 'rebuigs' : 'rebudes');
  if (com === 'az') return tothom;
  return [...grups.grups.flatMap(g => deMesAMenys(g.membres, 'rebudes')), ...tothom.filter(i => grups.de[i] < 0)];
}

/* Files: qui tria. Columnes: qui rep l'elecció. */
export function matriu(R, grups, { ambit = 'tot', signe = 'pos', ordre: com = 'grups', sel = null, noms: ambNoms = true } = {}, W = 920, H = 600, noms) {
  const res = R[ambit];
  const n = res.n;
  const camp = signe === 'neg' ? 'rebuigs' : 'rebudes';
  const ordre = ordreMatriu(res, grups, com, signe, ambNoms);
  const sencers = noms || res.persones.map(p => p.nom);
  const curts = abreuja(sencers);
  const nom = (i) => curts[i];
  const m0 = signe === 'neg' ? res.neg.m : res.pos.m;
  const quins = (f) => {
    const l = perVeure(res, res.persones.filter(p => f(p.i)).map(p => p.i), ambNoms).map(i => sencers[i]);
    return l.length ? llistaDe(l) : tr('ningú');
  };
  const descriu = (i) => {
    const d = { nom: sencers[i], fets: quins(j => m0[i][j]), rebuts: quins(j => m0[j][i]) };
    if (signe === 'neg') return res.persones[i].respost ? tr('{nom}. Rebuigs que fa: {fets}. Rebuigs que rep: {rebuts}.', d) : tr('{nom}. No ha respost. Rebuigs que rep: {rebuts}.', d);
    return res.persones[i].respost ? tr('{nom}. Ha triat: {fets}. L’han triat: {rebuts}.', d) : tr('{nom}. No ha respost. L’han triat: {rebuts}.', d);
  };
  /* Els títols dels totals van a la mateixa columna i a la mateixa fila que els noms, i també hi han de cabre. */
  const [titolRebuts, titolFets] = signe === 'neg' ? [tr('Rebuigs rebuts'), tr('Rebuigs fets')] : [tr('Eleccions rebudes'), tr('Eleccions fetes')];
  const llarg = Math.max(titolFets.length, ...res.persones.map(p => nom(p.i).length));
  const llargEsq = Math.max(titolRebuts.length, llarg);
  const c = Math.max(9, Math.min(34, (W - 50) / (n + 0.6 + llargEsq * 0.36), (H - 30) / (n + 0.6 + llarg * 0.27)));
  const lletra = Math.min(13, Math.max(8, c * 0.62));
  const esq = llargEsq * lletra * 0.55 + 12;
  const dalt = llarg * lletra * 0.46 + 12;
  const ample = esq + n * c + 52;
  const alt = dalt + n * c + 30;
  const x0 = Math.max(0, (W - ample) / 2) + esq;
  const y0 = dalt + Math.max(0, Math.min(14, (H - alt) / 2));
  const svg = s('svg', { xmlns: NS, viewBox: `0 0 ${f1(Math.max(W, ample))} ${f1(Math.max(alt + 8, Math.min(H, alt + 28)))}`, role: 'group', 'aria-label': frase({ tipus: 'matriu', signe }) });
  const talls = com === 'grups' ? grups.grups.reduce((l, g) => [...l, (l.at(-1) || 0) + g.membres.length], []) : [];

  ordre.forEach((i, k) => {
    const viu = sel === null || sel === i;
    svg.append(
      s('rect', { x: x0, y: f1(y0 + k * c), width: f1(n * c), height: f1(c), fill: sel === i ? '#e9e1f6' : k % 2 ? '#faf8fd' : '#f3eff9' }),
      text(x0 - 7, f1(y0 + k * c + c / 2 + lletra * 0.35), nom(i), { 'text-anchor': 'end', 'font-size': f1(lletra), 'font-weight': viu && sel !== null ? 700 : 500, 'data-i': i, style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': descriu(i) }),
      text(0, 0, nom(i), { 'text-anchor': 'start', 'font-size': f1(lletra), 'font-weight': viu && sel !== null ? 700 : 500, transform: `translate(${f1(x0 + k * c + c / 2 + lletra * 0.3)},${y0 - 6}) rotate(-58)`, 'data-i': i, style: 'cursor:pointer', 'aria-hidden': 'true' })
    );
  });
  if (sel !== null) svg.append(s('rect', { x: f1(x0 + ordre.indexOf(sel) * c), y: y0, width: f1(c), height: f1(n * c), fill: '#e9e1f6' }));
  const m = 1.1;
  const w = c - 2 * m;
  ordre.forEach((i, fila) => ordre.forEach((j, col) => {
    const x = x0 + col * c + m;
    const y = y0 + fila * c + m;
    if (i === j) { svg.append(s('rect', { x: f1(x), y: f1(y), width: f1(w), height: f1(w), rx: 2, fill: '#ddd4ea' })); return; }
    if (signe === 'neg') {
      if (!res.neg.m[i][j]) return;
      svg.append(s('rect', { x: f1(x), y: f1(y), width: f1(w), height: f1(w), rx: 3, fill: C.rebuig, 'fill-opacity': res.neg.m[j][i] ? 1 : 0.45 }));
      return;
    }
    const a = (ambit !== 'amistat') && R.academic.pos.m[i][j] > 0;
    const b = (ambit !== 'academic') && R.amistat.pos.m[i][j] > 0;
    if (!a && !b) return;
    /* El color ple vol dir que és mutu en aquell mateix àmbit. */
    const oa = R.academic.pos.m[j][i] > 0 ? 1 : 0.42;
    const ob = R.amistat.pos.m[j][i] > 0 ? 1 : 0.42;
    if (a && b) {
      svg.append(
        s('path', { d: `M${f1(x)},${f1(y)}h${f1(w)}L${f1(x)},${f1(y + w)}Z`, fill: C.academic, 'fill-opacity': oa }),
        s('path', { d: `M${f1(x + w)},${f1(y)}v${f1(w)}h${f1(-w)}Z`, fill: C.amistat, 'fill-opacity': ob })
      );
    } else svg.append(s('rect', { x: f1(x), y: f1(y), width: f1(w), height: f1(w), rx: 3, fill: a ? C.academic : C.amistat, 'fill-opacity': a ? oa : ob }));
  }));
  talls.slice(0, -1).concat(talls.at(-1) < n ? [talls.at(-1)] : []).forEach(t => svg.append(
    s('path', { d: `M${f1(x0 + t * c)},${y0}V${f1(y0 + n * c)}M${x0},${f1(y0 + t * c)}H${f1(x0 + n * c)}`, stroke: C.tinta, 'stroke-width': 1, 'stroke-opacity': 0.35 })
  ));
  const campE = signe === 'neg' ? 'rebuigsEmesos' : 'emeses';
  ordre.forEach((i, k) => {
    const p = res.persones[i];
    const fort = esPotLlegir(res) && (signe === 'neg' ? p.altNeg : p.altPos);
    svg.append(
      text(f1(x0 + k * c + c / 2), f1(y0 + n * c + lletra + 5), p[camp], { 'font-size': f1(lletra + 0.5), 'font-weight': fort || p[camp] === 0 ? 800 : 500, fill: signe === 'neg' ? C.rebuig : C.tinta }),
      text(f1(x0 + n * c + 14), f1(y0 + k * c + c / 2 + lletra * 0.35), p.respost ? p[campE] : '–', { 'font-size': f1(lletra), fill: C.tinta2 })
    );
  });
  svg.append(
    text(x0 - 7, f1(y0 + n * c + lletra + 5), titolRebuts, { 'text-anchor': 'end', 'font-size': f1(lletra), 'font-weight': 700, fill: C.tinta2 }),
    text(0, 0, titolFets, { 'text-anchor': 'start', 'font-size': f1(lletra), 'font-weight': 700, fill: C.tinta2, transform: `translate(${f1(x0 + n * c + 14 + lletra * 0.3)},${y0 - 6}) rotate(-58)` })
  );
  return svg;
}
