/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Orientació per al docent: què és un sociograma (a l'inici) i quines preguntes fer (a «Prepara»). */
import { h, omple, dialeg, opcions } from './ui.js';
import { icona } from './icones.js';
import { s, C, Escena } from './grafic.js';
import { TITOL, cercle, dibuix, goma } from './ajuda.js';
import { calcula, detectaGrups, nomAmbit, FORA } from './domini.js';
import { creaMini, TIPUS_PREGUNTA } from './plantilles.js';

/* ---------- què és un sociograma ---------- */

export const CASOS = [
  { ico: 'diana', titol: 'Al centre, qui rep més eleccions', qui: ['Aina'], text: 'El número diu quantes persones l’han triat.', fes: 'Pot ajudar a acollir algú nou o amb poques eleccions.' },
  { ico: 'enllac', titol: 'Línia gruixuda: elecció mútua', qui: ['Fatou', 'Omar'], text: 'S’han triat l’una a l’altra. La fletxa fina vol dir que només ho ha fet una de les dues.', fes: 'És una bona base per fer equips i triar seients.' },
  { ico: 'fora', titol: 'A fora, qui no rep cap elecció', qui: ['Vera'], text: 'Ha triat, però ningú no l’ha triat. Des de la taula del docent costa de veure.', fes: 'Asseu a prop seu una de les persones que ha triat.' },
  { ico: 'pany', titol: 'Un grup tancat', vista: 'grups', qui: ['Hugo', 'Nil', 'Pol'], text: 'Només es trien entre ells i ningú de fora els tria.', fes: 'No cal trencar-lo: amplia’l amb algú més.' },
  { ico: 'pont', titol: 'Qui fa de pont', vista: 'grups', qui: ['Jana'], text: 'Té eleccions mútues en més d’un grup.', fes: 'Compta-hi per connectar gent que no es relaciona.' }
];

/* El dibuix és de debò: surt dels mateixos càlculs que els resultats. */
function queHiVeus() {
  const soc = creaMini();
  const R = { tot: calcula(soc), academic: calcula(soc, 'academic'), amistat: calcula(soc, 'amistat') };
  const grups = detectaGrups(R.tot);
  const noms = R.tot.persones.map(p => p.nom);
  const escena = new Escena(null);
  const pinta = (cas, anima) => {
    const qui = cas ? cas.qui.map(n => noms.indexOf(n)) : [];
    escena.pinta(R, grups, {
      tipus: cas?.vista || 'diana', ambit: 'academic', signe: 'pos', linies: 'mutues', tancats: true,
      sel: qui.length === 1 ? qui[0] : null, ressalta: qui.length > 1 ? qui : null
    }, 560, 430, { noms, anima });
  };
  const llista = h('div.punts', CASOS.map((cas, k) => {
    const d = h('details.punt', { name: 'cas', open: k === 0 },
      h('summary', null, h('span.punt-ico', icona(cas.ico, 18)), h('span.punt-titol', cas.titol), icona('avall', 16)),
      h('p', cas.text), h('p.fes', icona('idea', 17), h('span', cas.fes)));
    d.addEventListener('toggle', () => { if (d.open) pinta(cas); else if (!llista.querySelector('[open]')) pinta(null); });
    return d;
  }));
  pinta(CASOS[0], false);
  return h('div.que-es', null,
    h('p.guia-entrada', 'És el dibuix de les relacions d’una classe. Cadascú respon en privat amb qui treballaria o amb qui passa l’estona, i les respostes es converteixen en línies.'),
    h('div.que-es-dibuix', { inert: '', 'aria-hidden': 'true' }, escena.svg), llista,
    h('p.nota', 'Classe inventada. El mètode ve de la sociometria de J. L. Moreno (1934).'));
}

/* ---------- per a què serveix ---------- */

const taula = (x, color, dalt) => s('g', {},
  s('rect', { x: x - 33, y: 22, width: 66, height: 86, rx: 22, fill: C.taca }),
  goma(dalt ? `M${x - 13},46H${x + 13}` : `M${x - 13},84H${x + 13}`, color),
  [[-15, 46], [15, 46], [-15, 84], [15, 84]].map(([dx, y]) => cercle(x + dx, y, 10, null)));
const petita = (x, dins) => s('g', {},
  [44, 28, 13].map((r, k) => s('circle', { cx: x, cy: 65, r, fill: C.anells[2 - k], stroke: '#fff', 'stroke-width': 2 })),
  cercle(x + 4, 63, 9, null, { fill: C.tinta }), cercle(x - 21, 79, 8, null), dins);
const DIBUIXOS = {
  equips: () => dibuix(taula(44, C.academic, true), taula(120, C.amistat, false), taula(196, C.academic, false)),
  fora: () => dibuix(
    [54, 36, 17].map((r, k) => s('ellipse', { cx: 92, cy: 65, rx: r * 1.5, ry: r, fill: C.anells[2 - k], stroke: '#fff', 'stroke-width': 2 })),
    s('path', { d: 'M108,60Q160,34 196,76', fill: 'none', stroke: C.amistat, 'stroke-width': 3, 'stroke-dasharray': '1 8', 'stroke-linecap': 'round' }),
    cercle(94, 62, 15, 4, { fill: C.tinta }, '#fff'), cercle(52, 84, 11, 3), cercle(128, 92, 11, 2), cercle(44, 46, 11, 2), cercle(208, 88, 14, 0, { 'stroke-width': 4.5 })),
  colonies: () => dibuix(
    s('rect', { x: 20, y: 24, width: 200, height: 76, rx: 18, fill: '#fff', stroke: C.tinta, 'stroke-width': 2.4 }),
    s('path', { d: 'M20,84H220', stroke: C.tinta, 'stroke-width': 2.4 }),
    [56, 114, 172].map(x => s('g', {}, s('rect', { x: x - 24, y: 34, width: 48, height: 40, rx: 9, fill: C.anells[2] }), goma(`M${x - 11},56H${x + 11}`, C.amistat), cercle(x - 11, 56, 8.5, null), cercle(x + 11, 56, 8.5, null))),
    [64, 176].map(x => cercle(x, 101, 11, null, { fill: C.tinta, stroke: '#fff', 'stroke-width': 3 }))),
  canvi: () => dibuix(
    petita(50, cercle(98, 34, 9, 0, { 'stroke-width': 3.4 })),
    s('path', { d: 'M112,65H132', stroke: C.tinta, 'stroke-width': 3, 'stroke-linecap': 'round' }), s('path', { d: 'M142,65l-12,-7v14Z', fill: C.tinta }),
    petita(192, s('g', {}, goma('M196,60Q210,46 207,44', C.academic), cercle(208, 42, 10, 3),
      s('rect', { x: 211, y: 20, width: 25, height: 16, rx: 8, fill: '#1b7f5c' }), s('text', { x: 223.5, y: 32, 'text-anchor': 'middle', 'font-family': TITOL, 'font-size': 11.5, 'font-weight': 700, fill: '#fff' }, '+3'))))
};

function perQue() {
  const targeta = (dib, titol, text) => h('li', null, DIBUIXOS[dib](), h('div', null, h('h3', titol), h('p', text)));
  return h('div.guia-bloc', null,
    h('ul.usos', null,
      targeta('equips', 'Fer equips i triar seients', 'L’app procura que cadascú tingui algú que ha triat i evita els rebuigs.'),
      targeta('fora', 'Veure a qui no tria ningú', 'És un senyal per estar-hi atent. Aquí veus a qui ha triat i els pots acostar.'),
      targeta('colonies', 'Preparar colònies i sortides', 'Habitacions, autocar i grups, sabent amb qui vol anar cadascú.'),
      targeta('canvi', 'Saber si les coses milloren', 'Torna’l a passar al cap d’uns mesos: l’app et diu què ha canviat.')),
    h('div.notes-metode', null,
      h('p', h('strong', 'Què no fa? '), 'No explica el perquè ni diagnostica res. És una pista: contrasta-la amb el que observes i amb l’equip docent.'),
      h('p', h('strong', 'I si hi ha assetjament? '), 'Amb un sociograma no n’hi ha prou per saber-ho. Si en tens indicis, activa el protocol del centre.')));
}

/* ---------- com es passa ---------- */

const PAUTES = [
  ['classe', 'Quan ja es coneixen', 'Un dia normal, quan el curs ja està rodat. Els primers dies diu ben poc.'],
  ['xat', 'Explica per a què és', 'Per conèixer millor el grup i poder ajudar. No hi ha respostes bones ni dolentes.'],
  ['pany', 'En silenci i en privat', 'Ningú no comenta què posa. Digues-los que cap company no ho veurà.'],
  ['historia', 'Si falta algú, un altre dia', 'Les respostes es queden en aquest ordinador encara que l’apaguis: torna a obrir la sala perquè respongui qui faltava.'],
  ['amaga', 'El resultat no s’ensenya', 'Ni a la classe ni a les famílies: és només per a l’equip docent.'],
  ['desa', 'Guarda’n una còpia', 'En un ordinador compartit o en una finestra d’incògnit es poden perdre: fes-ho abans de tancar.']
];

const comEsPassa = () => h('ul.guia-pautes', PAUTES.map(([ico, titol, text]) => h('li', null, h('span.pas-ico', icona(ico, 24)), h('div', null, h('h3', titol), h('p', text)))));

export function queEs() {
  const vistes = { que: queHiVeus, per: perQue, com: comEsPassa };
  const cos = h('div.guia-cos');
  const tria = (v) => omple(cos, vistes[v]());
  tria('que');
  return dialeg({
    titol: 'Què és un sociograma?', classe: 'ampla fons guia',
    cos: h('div', null, opcions('Apartats', [{ v: 'que', text: 'Què hi veus' }, { v: 'per', text: 'Per a què serveix' }, { v: 'com', text: 'Com es passa' }], 'que', tria, 'guia-apartats'), cos)
  });
}

/* ---------- quines preguntes faig? ---------- */

/* te(tipus, text): ja hi és? · alterna(tipus, text): l'afegeix o la treu. Amb respostes recollides, només informa. */
export function quinesPreguntes({ te, alterna, bloquejat }) {
  const exemple = (t, text) => {
    const b = h('button', { type: 'button', disabled: bloquejat, onclick: () => { alterna(t, text); mira(); } });
    const mira = () => {
      const hi = te(t, text);
      b.setAttribute('aria-pressed', String(hi));
      b.title = hi ? 'Treu-la del qüestionari' : 'Afegeix-la al qüestionari';
      omple(b, icona(hi ? 'fet' : 'mes', 16), h('span', text));
    };
    mira();
    return b;
  };
  const targeta = (t) => h(`li.${t.ambit}${t.signe < 0 ? '.negativa' : ''}`, null,
    h('h3', icona(t.ambit === FORA ? 'xat' : t.ambit, 18), nomAmbit(t.ambit), t.ambit === FORA ? null : h('span', icona(t.signe < 0 ? 'menys' : 'mes', 14), t.signe < 0 ? 'negativa' : 'positiva')),
    h('p', t.diu), h('p.serveix', t.per),
    h('div.exemples', t.exemples.map(text => exemple(t, text))));
  return dialeg({
    titol: 'Quines preguntes faig?', classe: 'ampla fons guia',
    cos: h('ul.tipus-preguntes', TIPUS_PREGUNTA.map(targeta), h('li.pistes', null,
      h('h3', icona('idea', 18), 'Per encertar-les'),
      h('p', h('strong', 'Situacions properes: '), 'seure, un treball, el pati.'),
      h('p', h('strong', 'Dues preguntes per àmbit, '), 'amb tres tries cadascuna: el resultat és més estable. Amb una sola tria, més d’un terç de la classe es pot quedar a zero per casualitat.'),
      h('p', h('strong', 'Fes-ne de negatives només si et calen '), 'i acaba amb una de positiva. Pregunta «amb qui et costa…», no «qui molesta…».')))
  });
}
