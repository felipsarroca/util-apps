/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Imatge, full de càlcul i informe. Tot es genera al navegador. */
import { h, omple, avis, baixa, nomFitxer, dataCurta } from './ui.js';
import { AMBITS, FORA, NOMS_TIPUS, SENSE_LIMIT, nomAmbit, detectaGrups, lectura, esments, fiabilitat, perVeure } from './domini.js';
import { estatic, matriu, llegenda, s, C, TEXTOS_MAPA } from './grafic.js';
import { llibre, E } from './xlsx.js';

const TITOL = '"Bricolage Grotesque", Figtree, system-ui, sans-serif';
const LLETRA = 'Figtree, system-ui, "Segoe UI", sans-serif';
const NOM_VISTA = { diana: 'Diana', grups: 'Grups', mapa: 'Mapa', matriu: 'Matriu' };

/* ---------- imatge ---------- */

const EXT = /[\u0100-\u024f\u1e00-\u1eff]/;
const FONTS = [
  ['Bricolage Grotesque', 'assets/fonts/bricolage-latin.woff2', ''],
  ['Figtree', 'assets/fonts/figtree-latin.woff2', ''],
  ['Figtree', 'assets/fonts/figtree-latin-ext.woff2', 'unicode-range:U+100-24F,U+1E00-1EFF;']
];
/* Les lletres viatgen dins del fitxer: la imatge es veu igual a qualsevol ordinador.
   La tercera només s'hi posa si algun nom la necessita (ł, ş, ć…). */
async function estilFonts(text) {
  try {
    const l = await Promise.all(FONTS.filter(f => !f[2] || EXT.test(text)).map(async ([familia, url, rang]) => {
      const b = await (await fetch(url)).blob();
      const dades = await new Promise((be, mal) => { const f = new FileReader(); f.onload = () => be(f.result); f.onerror = mal; f.readAsDataURL(b); });
      return `@font-face{font-family:"${familia}";font-weight:200 900;${rang}src:url(${dades}) format("woff2")}`;
    }));
    return l.join('');
  } catch { return ''; }
}

/* Si el docent ha deixat preguntes fora del recompte, les exportacions ho diuen. */
export const textCompten = ([ara, totes]) => `${ara === 1 ? 'compta' : 'compten'} ${ara} de ${totes} preguntes`;
/* Les de fora del dibuix no entren en aquest recompte: van a part. */
const blocsPreguntes = (soc, compten) => (compten ? [
  [`${compten[0] === 1 ? 'Pregunta que hi compta' : 'Preguntes que hi compten'} (${compten[0]} de ${compten[1]})`, soc.preguntes.filter(q => q.ambit !== FORA)],
  [nomAmbit(FORA), soc.preguntes.filter(q => q.ambit === FORA)]
].filter(([, l]) => l.length) : [['Preguntes', soc.preguntes]]);

const subtitol = (soc, R, vista) => {
  const ambit = vista.ambit === 'tot' ? '' : AMBITS[vista.ambit].nom.toLowerCase();
  const que = vista.tipus !== 'mapa' ? ambit : vista.mapa === 'ambits' ? 'treball i amistat' : `eleccions i rebuigs${ambit ? ` (${ambit})` : ''}`;
  return [
    `${NOM_VISTA[vista.tipus]}${que ? `: ${que}` : ''}${vista.signe === 'neg' ? ' (rebuigs)' : ''}`,
    vista.canvis && vista.tipus !== 'matriu' ? `canvis des de «${vista.desDe}»` : null,
    `${R.tot.participacio.fets} de ${R.tot.participacio.total} respostes`,
    vista.compten ? `hi ${textCompten(vista.compten)}` : null,
    dataCurta(soc.creat)
  ].filter(Boolean).join(' · ');
};

export function imatgeSvg({ soc, R, grups, vista, noms }, estil = '') {
  const W = 1600;
  const H = 1080;
  const w = 1000;
  const alt = 600;
  const net = { ...vista, sel: null, ressalta: null };
  const dib = vista.tipus === 'matriu' ? matriu(R, grups, net, w, alt, noms) : estatic(R, grups, net, w, alt, noms);
  dib.setAttribute('x', 50);
  dib.setAttribute('y', 104);
  dib.setAttribute('width', 1500);
  dib.setAttribute('height', 900);
  const { g, ample } = llegenda(R, net);
  const k = Math.min(1.45, 1500 / Math.max(1, ample));
  g.setAttribute('transform', `translate(${(W - ample * k) / 2},1042) scale(${k})`);
  return s('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: `0 0 ${W} ${H}`, width: W, height: H },
    estil && s('style', {}, estil),
    s('rect', { width: W, height: H, fill: '#fff' }),
    s('text', { x: 50, y: 62, 'font-family': TITOL, 'font-size': 36, 'font-weight': 700, fill: C.tinta }, soc.titol || 'Sociograma'),
    s('text', { x: 1550, y: 60, 'text-anchor': 'end', 'font-family': LLETRA, 'font-size': 21, fill: C.tinta2 }, subtitol(soc, R, vista)),
    dib, g);
}

const textSvg = async (d) => `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(imatgeSvg(d, await estilFonts(`${d.soc.titol}${d.noms.join('')}`)))}`;

async function png(d) {
  const url = URL.createObjectURL(new Blob([await textSvg(d)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 2400;
    c.height = 1620;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((be, mal) => c.toBlob(b => (b ? be(b) : mal(new Error('png'))), 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}

const nomImatge = ({ soc, vista }) => `${nomFitxer(soc.titol)} · ${NOM_VISTA[vista.tipus].toLowerCase()}`;

export async function baixaImatge(d, format) {
  try {
    if (format === 'svg') baixa(new Blob([await textSvg(d)], { type: 'image/svg+xml' }), `${nomImatge(d)}.svg`);
    else baixa(await png(d), `${nomImatge(d)}.png`);
    avis('Imatge desada a les baixades');
  } catch { avis('No s’ha pogut fer la imatge en aquest navegador', 'alerta'); }
}

export async function copiaImatge(d) {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png(d) })]);
    avis('Imatge copiada. Enganxa-la on vulguis.');
  } catch { baixaImatge(d, 'png'); }
}

/* ---------- full de càlcul ---------- */

/* «equips»: els últims que s'han vist i de quines eleccions surten, que poden no ser les que es miren ara. */
export function llibreDe({ soc, R, grups, noms, vista, equips }) {
  const T = R.tot;
  const nom = (i) => noms[i];
  const gent = perVeure(T, T.persones.map(p => p.i), vista.noms).map(i => T.persones[i]);
  const quins = (l, rang) => (rang ? l : perVeure(T, l, vista.noms)).map(nom).join(', ');
  const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
  const cap = (l) => l.map(t => [t, E.cap]);
  const n = T.n;
  const aPart = esments(soc, T);
  const maxTries = (r) => r.preguntes.pos.reduce((t, q) => t + Math.min(q.max === SENSE_LIMIT ? n - 1 : q.max, n - 1), 0);

  const index = (r) => [
    `${r.participacio.fets} de ${n}`, r.eleccions, r.correspostes.parelles, `${r.correspostes.pct} %`,
    `${pct(r.eleccions, n * (n - 1))} %`, `${pct(2 * r.correspostes.parelles, n * Math.min(n - 1, maxTries(r) || 1))} %`,
    r.persones.filter(p => p.rebudes === 0).length
  ];
  const files = ['Respostes', 'Eleccions (cada persona triada compta una vegada)', 'Parelles que es trien mútuament', 'Coherència: eleccions que són mútues', 'Activitat: eleccions fetes de totes les possibles', 'Cohesió: mútues de totes les que permetia el qüestionari', 'Persones que ningú no ha triat'];
  const cols = [['Tot', index(T)], ...(R.academic.hiHaPos ? [['Acadèmic', index(R.academic)]] : []), ...(R.amistat.hiHaPos ? [['Amistat', index(R.amistat)]] : [])];
  const resum = [
    [[soc.titol || 'Sociograma', E.titol]], [`${dataCurta(soc.creat)} · Document confidencial`], [],
    cap(['Índexs del grup', ...cols.map(c => c[0])]),
    ...files.map((t, k) => [t, ...cols.map(c => [c[1][k], E.centre])]), [],
    ...blocsPreguntes(soc, vista.compten).flatMap(([titol, l]) => [
      cap([titol, 'Àmbit', 'Sentit', 'Respostes']),
      ...l.map(q => [[q.text, E.ajust], nomAmbit(q.ambit), q.ambit === FORA ? '–' : q.signe === 1 ? 'Positiva' : 'Negativa', q.max === SENSE_LIMIT ? 'Sense límit' : `Fins a ${q.max}`]), []
    ]),
    cap(['Què s’hi veu', '']),
    ...lectura(soc, T, grups).map(p => [[p.titol, E.ajust], p.parelles ? p.parelles.map(([a, b]) => `${nom(a)} ${p.sentit ? '→' : '–'} ${nom(b)}`).join(', ') : p.grups ? p.grups.map(g => quins(grups.grups[g].membres)).join(' | ') : quins(p.qui, p.rang)]),
    ...aPart.map(e => [[e.q.text, E.ajust], e.qui.map(i => `${nom(i)} (${e.rebudes[i]})`).join(', ') || 'Ningú no hi destaca'])
  ];

  const ambNeg = T.hiHaNeg;
  const alumnat = [
    cap(['Núm.', 'Nom', 'Ha respost', 'L’han triat', 'Per treballar', 'Per amistat', 'Mútues', 'Ha triat', ...(ambNeg ? ['L’eviten', 'Evita'] : []), 'Posició al grup', 'Grup natural', 'Es trien mútuament', ...aPart.map(e => e.q.text)]),
    ...gent.map(p => [
      p.i + 1, nom(p.i), p.respost ? 'Sí' : 'No', p.rebudes, R.academic.hiHaPos ? R.academic.persones[p.i].rebudes : '–', R.amistat.hiHaPos ? R.amistat.persones[p.i].rebudes : '–', p.mutues.length, p.respost ? p.emeses : '–',
      ...(ambNeg ? [p.rebuigs, p.respost ? p.rebuigsEmesos : '–'] : []), NOMS_TIPUS[p.tipus].curt, grups.de[p.i] < 0 ? '–' : grups.de[p.i] + 1, quins(p.mutues), ...aPart.map(e => e.rebudes[p.i])
    ])
  ];

  const taula = (signe) => {
    const m = signe === 1 ? T.pos : T.neg;
    return [
      [[signe === 1 ? 'Ha triat ↓ · L’han triat →' : 'Evita ↓ · L’eviten →', E.cap], ...gent.map(p => [nom(p.i), E.girat]), ['Total', E.girat]],
      ...gent.map(p => [[nom(p.i), E.fort], ...gent.map(q => {
        if (p.i === q.i) return ['', E.jo];
        const a = (signe === 1 ? R.academic.pos : R.academic.neg).m[p.i][q.i];
        const b = (signe === 1 ? R.amistat.pos : R.amistat.neg).m[p.i][q.i];
        if (!a && !b) return ['', E.centre];
        /* Les eleccions són mútues si coincideixen en l'àmbit; els rebuigs, siguin per al que siguin. */
        const ma = signe === 1 && R.academic.pos.m[q.i][p.i] > 0 ? '•' : '';
        const mb = signe === 1 && R.amistat.pos.m[q.i][p.i] > 0 ? '•' : '';
        const mutu = signe === -1 && m.m[q.i][p.i] > 0 ? '•' : '';
        return [`${a ? `T${ma}` : ''}${b ? `A${mb}` : ''}${mutu}`, signe === -1 ? E.rebuig : a && b ? E.tots : a ? E.academic : E.amistat];
      }), [p.respost ? m.emeses[p.i] : '–', E.centre]]),
      [['Total', E.fort], ...gent.map(p => [m.rebudes[p.i], E.centre])], [],
      [`T = per treballar · A = per amistat · • = ${signe === 1 ? 'mútua' : 'mutu'}`]
    ];
  };

  const respostes = [
    cap(['Nom', 'Com', ...soc.preguntes.map(q => q.text)]),
    ...gent.filter(p => soc.respostes[p.id]).map(p => {
      const r = soc.respostes[p.id];
      return [[nom(p.i), E.fort], { xarxa: 'Ordinador propi', aqui: 'Per torns', paper: 'Paper' }[r.via] || '', ...soc.preguntes.map(q => [(r.tries[q.id] || []).map(id => nom(T.index.get(id))).join(', '), E.ajust])];
    })
  ];
  const amplesM = [16, ...T.persones.map(() => 4.6), 6];
  const gentDe = equips?.llista.map(e => perVeure(T, e.map(id => T.index.get(id)), vista.noms));
  return llibre([
    { nom: 'Resum', files: resum, amples: [52, 40, 14, 14] },
    { nom: 'Alumnat', files: alumnat, amples: [6, 18, 11, 11, 13, 12, 9, 9, ...(ambNeg ? [10, 8] : []), 26, 13, 46, ...aPart.map(() => 38)], fixa: 'C2' },
    { nom: 'Eleccions', files: taula(1), amples: amplesM, fixa: 'B2' },
    ...(ambNeg ? [{ nom: 'Rebuigs', files: taula(-1), amples: amplesM, fixa: 'B2' }] : []),
    { nom: 'Respostes', files: respostes, amples: [18, 16, ...soc.preguntes.map(() => 34)], fixa: 'B2' },
    ...(gentDe ? [{ nom: 'Equips', files: [cap(gentDe.map((_, k) => `Equip ${k + 1}`)), ...Array.from({ length: Math.max(...gentDe.map(e => e.length)) }, (_, r) => gentDe.map(e => (e[r] === undefined ? '' : nom(e[r])))), [], [equips.origen]], amples: gentDe.map(() => 18) }] : [])
  ]);
}

export function baixaFull(d) {
  baixa(llibreDe({ ...d, grups: detectaGrups(d.R.tot) }), `${nomFitxer(d.soc.titol)} · sociograma.xlsx`);
  avis('Full de càlcul desat a les baixades');
}

/* ---------- informe ---------- */

export function informe({ soc, R, noms, vista: { noms: ambNoms, compten } }) {
  const T = R.tot;
  const grups = detectaGrups(T);
  const nom = (i) => noms[i];
  const quins = (l, rang) => (rang ? l : perVeure(T, l, ambNoms)).map(nom).join(', ');
  const dos = R.academic.hiHaPos && R.amistat.hiHaPos;
  const net = { ambit: 'tot', signe: 'pos', linies: 'mutues', ordre: 'grups', sel: null, noms: ambNoms, tancats: grups.grups.some(g => g.tancat) };
  const figura = (titol, vista, W, H) => {
    const dib = vista.tipus === 'matriu' ? matriu(R, grups, vista, W, H, noms) : estatic(R, grups, vista, W, H, noms);
    const { g, alt } = llegenda(R, vista, W);
    return h('figure', null, h('figcaption', titol), dib, s('svg', { class: 'll', viewBox: `0 -11 ${W} ${alt}` }, g));
  };
  const xifra = (n, t) => h('div', null, h('strong', n), h('span', t));
  const punts = lectura(soc, T, grups);
  const aPart = esments(soc, T);
  return [
    h('section.full', null,
      h('header', null, h('div', null, h('h1', soc.titol || 'Sociograma'), h('p', `${dataCurta(soc.creat)}${compten ? ` · Hi ${textCompten(compten)}` : ''}`)), h('p.confidencial', 'Confidencial · només per a l’equip docent')),
      h('div.xifres', null, xifra(`${T.participacio.fets}/${T.n}`, 'han respost'), xifra(`${T.correspostes.pct} %`, 'eleccions mútues'), xifra(grups.grups.length, grups.grups.length === 1 ? 'grup' : 'grups')),
      figura('Diana: al centre, qui rep més eleccions; a fora, qui no n’ha rebut cap', { ...net, tipus: 'diana' }, 900, 720),
      fiabilitat(T).map(a => h('p.fiable', a.text))),
    punts.length || aPart.length ? h('section.full', null, h('h2', 'Què s’hi veu'),
      punts.map(p => h('div.punt', null, h('h3', p.titol), h('div', null,
        h('p.qui', p.parelles ? p.parelles.map(([a, b]) => `${nom(a)} ${p.sentit ? '→' : 'i'} ${nom(b)}`).join(' · ') : p.grups ? p.grups.map(g => quins(grups.grups[g].membres)).join(' · ') : quins(p.qui, p.rang)),
        h('p', `${p.text} `, h('em', p.accio))))),
      aPart.map(e => h('div.punt', null, h('h3', e.q.text), h('div', null,
        h('p.qui', e.qui.map(i => `${nom(i)} (${e.rebudes[i]})`).join(', ') || 'Ningú no hi destaca'),
        h('p', 'Pregunta fora del dibuix: qui hi surt tres vegades o més, i més del que passaria per atzar.'))))) : null,
    h('section.full', null,
      figura('Grups que surten de les eleccions', { ...net, tipus: 'grups' }, 900, 560),
      dos ? figura(`Mapa: ${TEXTOS_MAPA.ambits.x.toLowerCase()} i ${TEXTOS_MAPA.ambits.y.toLowerCase()}`, { ...net, tipus: 'mapa', mapa: 'ambits' }, 900, 520) : null),
    h('section.full', null, figura('Totes les eleccions: a cada fila, a qui tria cada persona', { ...net, tipus: 'matriu' }, 900, 900),
      h('div.metode', null, blocsPreguntes(soc, compten).map(([titol, l]) => [h('h3', titol), h('ol', l.map(q => h('li', `${q.text} (${nomAmbit(q.ambit).toLowerCase()}${q.ambit === FORA ? '' : q.signe === 1 ? ', positiva' : ', negativa'}, ${q.max === SENSE_LIMIT ? 'sense límit' : `fins a ${q.max}`})`)))]),
        h('h3', 'Com s’ha calculat'),
        h('p', '«Moltes eleccions» i «molts rebuigs» volen dir més del que sortiria per atzar amb les respostes de la classe (p ≤ 0,05; Newcomb i Bukowski, 1983, segons els criteris de Muñoz Tinoco, Moreno i Jiménez, 2008), i de tres persones o més. El sociograma descriu relacions en un moment concret i no n’explica el perquè: cal contrastar-lo amb l’observació.'))),
    h('section.full', null, h('h2', 'Persona a persona'),
      h('table', null,
        h('thead', h('tr', ['Nom', ...(dos ? ['Per treballar', 'Per amistat'] : ['L’han triat']), 'Mútues', ...(T.hiHaNeg ? ['L’eviten'] : []), 'Posició al grup'].map(t => h('th', t)))),
        h('tbody', perVeure(T, T.persones.map(p => p.i), ambNoms).map(i => T.persones[i]).map(p => h('tr', null, h('td', nom(p.i), p.respost ? null : ' *'),
          ...(dos ? [h('td.n', R.academic.persones[p.i].rebudes), h('td.n', R.amistat.persones[p.i].rebudes)] : [h('td.n', p.rebudes)]),
          h('td.n', p.mutues.length), T.hiHaNeg ? h('td.n', p.rebuigs) : null, h('td', NOMS_TIPUS[p.tipus].curt))))),
      T.participacio.fets < T.n ? h('p.petit', '* No ha respost.') : null)
  ];
}

export function imprimeixInforme(d) {
  const zona = document.getElementById('impressio');
  zona.className = 'informe';
  omple(zona, informe(d));
  document.body.dataset.imprimeix = 'informe';
  /* Un quadre de marge perquè el navegador hagi col·locat els dibuixos. */
  requestAnimationFrame(() => setTimeout(() => window.print(), 60));
}
