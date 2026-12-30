/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Imatges i full de càlcul. Tot es genera al navegador. L'informe és a informe.js. */
import { avis, baixa, nomFitxer, dataCurta } from './ui.js';
import { AMBITS, FORA, NOMS_TIPUS, SENSE_LIMIT, nomAmbit, companyia, consells, detectaGrups, esPotLlegir, lectura, lletres, perBlocs, esments, perVeure } from './domini.js';
import { llistaDe, tr, trn } from './idioma.js';
import { descriuVista, estatic, matriu, llegenda, nomVista, s, C } from './grafic.js';
import { nomsCurts, planolNet } from './vista-seients.js';
import { llibre, E } from './xlsx.js';

const TITOL = '"Bricolage Grotesque", Figtree, system-ui, sans-serif';
const LLETRA = 'Figtree, system-ui, "Segoe UI", sans-serif';

/* ---------- quines preguntes hi ha darrere de cada cosa ---------- */

/* Quantes persones es podien triar. */
export const maximDe = (q) => (q.max === SENSE_LIMIT ? tr('sense límit') : trn(q.max, 'fins a {n} persona', 'fins a {n} persones'));
const sentitDe = (q) => (q.signe === 1 ? tr('Positiva') : tr('Negativa'));
/* Si el docent ha deixat preguntes fora del recompte, les exportacions ho diuen. */
export const textCompten = ([n, total]) => trn(n, 'Hi compta {n} de {total} preguntes', 'Hi compten {n} de {total} preguntes', { total });

/* D'on surt un dibuix, primer les positives. Els cercles de «molts rebuigs» venen de les negatives: per això hi són
   també quan es miren les eleccions. I els grups surten de les eleccions, encara que s'hi mirin els rebuigs. Les de
   qualitats no surten a cap dibuix. */
export const preguntesDe = (soc, { tipus, ambit, signe }) => soc.preguntes
  .filter(q => q.ambit !== FORA && (ambit === 'tot' || q.ambit === ambit) && (tipus === 'grups' || (signe === 'neg' ? q.signe === -1 : tipus !== 'matriu' || q.signe === 1)))
  .sort((a, b) => b.signe - a.signe);

/* Totes les que s'han fet, també les que ara no hi compten. */
export const taulaPreguntes = (soc, totes = soc.preguntes) => totes.map((q, k) => ({
  q, n: k + 1, ambit: nomAmbit(q.ambit), sentit: q.ambit === FORA ? '–' : sentitDe(q), maxim: maximDe(q),
  compta: q.ambit === FORA ? tr('A part') : soc.preguntes.some(x => x.id === q.id) ? tr('Sí') : tr('Ara no')
}));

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

/* Amplada real d'un text, per partir-lo en línies o encongir-lo. */
let llapis;
function amplada(text, mida, pes, familia) {
  llapis ??= document.createElement('canvas').getContext('2d');
  llapis.font = `${pes} ${mida}px ${familia}`;
  return llapis.measureText(text).width;
}
function parteix(text, maxim, mida, pes) {
  const hiCap = (t) => amplada(t, mida, pes, LLETRA) <= maxim;
  const l = [''];
  for (const mot of text.split(/\s+/)) {
    const prova = l.at(-1) ? `${l.at(-1)} ${mot}` : mot;
    if (hiCap(prova)) { l[l.length - 1] = prova; continue; }
    if (l.at(-1)) l.push('');
    /* Un mot més llarg que la línia, com una adreça, es parteix per on calgui. */
    for (const x of lletres(mot)) { if (l.at(-1) && !hiCap(l.at(-1) + x)) l.push(''); l[l.length - 1] += x; }
  }
  return l;
}

/* Al peu de la imatge: què s'ha preguntat, de quina mena era i quantes persones es podien triar. */
function peuPreguntes(soc, vista, W) {
  const l = preguntesDe(soc, vista);
  const ambits = Object.keys(AMBITS).filter(a => l.some(q => q.ambit === a));
  const meitat = Math.ceil(l.length / 2);
  /* Amb tots dos àmbits, una columna per a cadascun; amb un de sol, les preguntes es reparteixen. */
  const columnes = ambits.length > 1 ? ambits.map(a => l.filter(q => q.ambit === a)) : [l.slice(0, meitat), l.slice(meitat)];
  const [separa, sagnat, mida, linia] = [60, 34, 20, 26];
  const w = (W - separa) / 2;
  const text = (x, y, t, a) => s('text', { x, y, 'font-family': LLETRA, 'font-size': mida, fill: C.tinta, ...a }, t);
  const g = s('g', {}, s('path', { d: `M0,0H${W}`, stroke: '#ddd3ea', 'stroke-width': 1.5 }));
  let alt = 0;
  columnes.forEach((columna, k) => {
    const x = k * (w + separa);
    const ambit = ambits[Math.min(k, ambits.length - 1)];
    const color = ambit === 'amistat' ? '#8a5200' : C.academic;
    let y = 38;
    if (k < ambits.length) g.append(text(x, y, ambit === 'amistat' ? tr('Preguntes d’amistat') : tr('Preguntes acadèmiques'), { 'font-family': TITOL, 'font-size': 21, 'font-weight': 700, fill: color }));
    y += 32;
    for (const q of columna) {
      const to = q.signe === 1 ? C[q.ambit] : C.rebuig;
      g.append(
        s('circle', { cx: x + 11, cy: y - 7, r: 10, fill: q.signe === 1 ? to : '#fff', stroke: to, 'stroke-width': 2.2 }),
        s('path', { d: `M${x + 6},${y - 7}h10${q.signe === 1 ? `M${x + 11},${y - 12}v10` : ''}`, stroke: q.signe === 1 ? '#fff' : to, 'stroke-width': 2.4, 'stroke-linecap': 'round' })
      );
      for (const t of parteix(q.text, w - sagnat, mida, 500)) { g.append(text(x + sagnat, y, t, { 'font-weight': 500 })); y += linia; }
      g.append(text(x + sagnat, y - 2, `${sentitDe(q)} · ${maximDe(q)}`, { 'font-size': 17, fill: C.tinta2 }));
      y += 32;
    }
    alt = Math.max(alt, y - 18);
  });
  return { g, alt };
}

export function imatgeSvg({ soc, R, grups, vista, noms }, estil = '') {
  const W = 1600;
  const [w, alt, vora, util] = [1000, 600, 50, 1500];
  const net = { ...vista, sel: null, ressalta: null };
  const text = (x, y, t, a) => s('text', { x, y, 'font-family': LLETRA, 'font-size': 20, fill: C.tinta2, ...a }, t);
  /* El plànol s'acaba penjant a la classe: només hi ha els noms. */
  if (vista.tipus === 'seients') {
    const pla = planolNet(soc, R.tot, nomsCurts(R.tot, vista.noms));
    const [, , pw, ph] = pla.getAttribute('viewBox').split(' ').map(Number);
    const k = Math.min(util / pw, 1000 / ph, 1.9);
    for (const [c, x] of Object.entries({ x: (W - pw * k) / 2, y: 100, width: pw * k, height: ph * k })) pla.setAttribute(c, x);
    const H = Math.ceil(100 + ph * k + 40);
    return s('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: `0 0 ${W} ${H}`, width: W, height: H },
      estil && s('style', {}, estil), s('rect', { width: W, height: H, fill: '#fff' }),
      text(vora, 62, soc.titol || tr('Sociograma'), { 'font-family': TITOL, 'font-size': Math.min(38, (38 * (util - 200)) / amplada(soc.titol || '-', 38, 700, TITOL)), 'font-weight': 700, fill: C.tinta }), pla);
  }
  const dib = vista.tipus === 'matriu' ? matriu(R, grups, net, w, alt, noms) : estatic(R, grups, net, w, alt, noms);
  for (const [k, x] of Object.entries({ x: vora, y: 122, width: util, height: 900 })) dib.setAttribute(k, x);

  const titol = soc.titol || tr('Sociograma');
  const dreta = [tr('{n} de {total} respostes', { n: R.tot.participacio.fets, total: R.tot.participacio.total }), dataCurta(soc.creat)].join(' · ');
  const mida = Math.max(20, Math.min(38, (38 * (util - 60 - amplada(dreta, 20, 400, LLETRA))) / amplada(titol, 38, 700, TITOL)));
  const que = [...descriuVista(R, net), vista.canvis && vista.tipus !== 'matriu' ? tr('Canvis des de «{titol}»', { titol: vista.desDe }) : null, vista.compten ? textCompten(vista.compten) : null].filter(Boolean).join(' · ');

  /* La llegenda, en una sola línia si s'hi llegeix bé. */
  let ll = llegenda(R, net);
  if (ll.ample * 1.2 > util) ll = llegenda(R, net, util / 1.3);
  const k = Math.min(1.45, util / Math.max(1, ll.ample));
  ll.g.setAttribute('transform', `translate(${(W - ll.ample * k) / 2},1058) scale(${k})`);
  const peu = peuPreguntes(soc, net, util);
  const y = 1058 + (ll.alt - 22) * k + 40;
  peu.g.setAttribute('transform', `translate(${vora},${y})`);
  const H = Math.ceil(y + peu.alt + 34);
  return s('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: `0 0 ${W} ${H}`, width: W, height: H },
    estil && s('style', {}, estil),
    s('rect', { width: W, height: H, fill: '#fff' }),
    text(vora, 62, titol, { 'font-family': TITOL, 'font-size': mida, 'font-weight': 700, fill: C.tinta }),
    text(W - vora, 60, dreta, { 'text-anchor': 'end' }),
    text(vora, 98, que, { 'font-size': 22, 'font-weight': 600 }),
    dib, ll.g, peu.g);
}

const textSvg = async (d) => `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(imatgeSvg(d, await estilFonts([d.soc.titol, ...d.noms, ...d.soc.preguntes.map(q => q.text)].join(''))))}`;

async function png(d) {
  const url = URL.createObjectURL(new Blob([await textSvg(d)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 2400;
    c.height = Math.round((2400 * img.naturalHeight) / img.naturalWidth);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((be, mal) => c.toBlob(b => (b ? be(b) : mal(new Error('png'))), 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}

/* «3r B · diana · acadèmic · rebuigs»: dues imatges de vistes diferents no tenen mai el mateix nom. */
const nomImatge = ({ soc, R, vista }) => [nomFitxer(soc.titol), ...(vista.tipus === 'seients' ? [nomVista('seients')] : descriuVista(R, vista)).map(x => x.toLowerCase())].join(' · ');

export async function baixaImatge(d, format) {
  try {
    if (format === 'svg') baixa(new Blob([await textSvg(d)], { type: 'image/svg+xml' }), `${nomImatge(d)}.svg`);
    else baixa(await png(d), `${nomImatge(d)}.png`);
    avis(tr('Imatge desada a les baixades'));
  } catch { avis(tr('No s’ha pogut fer la imatge en aquest navegador'), 'alerta'); }
}

export async function copiaImatge(d) {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png(d) })]);
    avis(tr('Imatge copiada. Enganxa-la on vulguis.'));
  } catch { baixaImatge(d, 'png'); }
}

/* ---------- full de càlcul ---------- */

/* «equips»: els últims que s'han vist i de quines eleccions surten, que poden no ser les que es miren ara.
   «totes»: les preguntes que s'han fet, també les que no hi compten. «amb»: els resultats amb tots els rebuigs, per als consells. */
export function llibreDe({ soc, totes = soc.preguntes, R, amb = R.tot, grups, noms, vista, equips }) {
  const T = R.tot;
  const nom = (i) => noms[i];
  const gent = perVeure(T, T.persones.map(p => p.i), vista.noms).map(i => T.persones[i]);
  const quins = (l, rang) => (rang ? l : perVeure(T, l, vista.noms)).map(nom).join(', ');
  const pct = (a, b) => tr('{n} %', { n: b ? Math.round((100 * a) / b) : 0 });
  const cap = (l) => l.map(t => [t, E.cap]);
  const n = T.n;
  const llegible = esPotLlegir(T);
  const aPart = esments(soc, T);
  const dos = R.academic.hiHaPos && R.amistat.hiHaPos;
  const maxTries = (r) => r.preguntes.pos.reduce((t, q) => t + Math.min(q.max === SENSE_LIMIT ? n - 1 : q.max, n - 1), 0);

  const index = (r) => [
    tr('{n} de {total}', { n: r.participacio.fets, total: n }), r.eleccions, r.correspostes.parelles, esPotLlegir(r) ? tr('{n} %', { n: r.correspostes.pct }) : '–',
    pct(r.eleccions, n * (n - 1)), pct(2 * r.correspostes.parelles, n * Math.min(n - 1, maxTries(r) || 1)),
    r.persones.filter(p => p.rebudes === 0).length
  ];
  const files = [tr('Respostes'), tr('Eleccions (cada persona triada compta una vegada)'), tr('Parelles que es trien mútuament'), tr('Coherència: eleccions que són mútues'), tr('Activitat: eleccions fetes de totes les possibles'), tr('Cohesió: mútues de totes les que permetia el qüestionari'), tr('Persones que ningú no ha triat')];
  const cols = dos ? [[tr('Tots dos'), index(T)], ...['academic', 'amistat'].map(a => [AMBITS[a].nom, index(R[a])])] : [[R.amistat.hiHaPos ? AMBITS.amistat.nom : AMBITS.academic.nom, index(T)]];
  const blocs = perBlocs(lectura(soc, T, grups, amb)).map(b => [b.titol, [
    ...b.punts.map(p => [[p.titol, E.ajust], p.parelles ? p.parelles.map(([a, b]) => `${nom(a)} ${p.sentit ? '→' : '–'} ${nom(b)}`).join(', ') : p.grups ? p.grups.map(g => quins(grups.grups[g].membres)).join(' | ') : quins(p.qui, p.rang)]),
    ...(b.clau === 'forts' && llegible ? aPart.map(e => [[e.q.text, E.ajust], e.qui.map(i => `${nom(i)} (${e.rebudes[i]})`).join(', ') || tr('Ningú no hi destaca')]) : [])
  ]]).filter(([, l]) => l.length);
  const resum = [
    [[soc.titol || tr('Sociograma'), E.titol]], [`${dataCurta(soc.creat)} · ${tr('Document confidencial')}`], ...(vista.compten ? [[textCompten(vista.compten)]] : []), [],
    cap([tr('Índexs del grup'), ...cols.map(c => c[0])]),
    ...files.map((t, k) => [t, ...cols.map(c => [c[1][k], E.centre])]),
    ...blocs.flatMap(([titol, l]) => [[], cap([titol, '']), ...l])
  ];
  const preguntes = [
    cap([tr('Núm.'), tr('Pregunta'), tr('Àmbit'), tr('Tipus'), tr('Es podien triar'), tr('Hi compta')]),
    ...taulaPreguntes(soc, totes).map(x => [x.n, [x.q.text, E.ajust], x.ambit, x.sentit, x.maxim, x.compta])
  ];

  const ambNeg = T.hiHaNeg;
  const queFer = (i) => consells(R, T, aPart, i, companyia(amb, i)).map(c => tr(c.text, { noms: llistaDe([...c.noms.map(nom), c.mes].filter(Boolean)) })).join(' ');
  const alumnat = [
    cap([tr('Núm.'), tr('Nom'), tr('Ha respost'), tr('Eleccions rebudes'), tr('Per treballar'), tr('Per amistat'), tr('Mútues'), tr('Eleccions fetes'), ...(ambNeg ? [tr('Rebuigs rebuts'), tr('Rebuigs fets')] : []), tr('Posició al grup'), tr('Grup natural'), tr('Es trien mútuament'), ...aPart.map(e => e.q.text), tr('Què pots fer')]),
    ...gent.map(p => [
      p.i + 1, nom(p.i), p.respost ? tr('Sí') : tr('No'), p.rebudes, R.academic.hiHaPos ? R.academic.persones[p.i].rebudes : '–', R.amistat.hiHaPos ? R.amistat.persones[p.i].rebudes : '–', p.mutues.length, p.respost ? p.emeses : '–',
      ...(ambNeg ? [p.rebuigs, p.respost ? p.rebuigsEmesos : '–'] : []), llegible ? NOMS_TIPUS[p.tipus].curt : '–', !llegible || grups.de[p.i] < 0 ? '–' : grups.de[p.i] + 1, quins(p.mutues), ...aPart.map(e => e.rebudes[p.i]), [queFer(p.i), E.ajust]
    ])
  ];

  const [lletraT, lletraA] = tr('T|A').split('|'); /* per treballar i per amistat */
  const taula = (signe) => {
    const m = signe === 1 ? T.pos : T.neg;
    return [
      [[signe === 1 ? tr('Ha triat ↓ · L’han triat →') : tr('Fa el rebuig ↓ · El rep →'), E.cap], ...gent.map(p => [nom(p.i), E.girat]), [tr('Total'), E.girat]],
      ...gent.map(p => [[nom(p.i), E.fort], ...gent.map(q => {
        if (p.i === q.i) return ['', E.jo];
        const a = (signe === 1 ? R.academic.pos : R.academic.neg).m[p.i][q.i];
        const b = (signe === 1 ? R.amistat.pos : R.amistat.neg).m[p.i][q.i];
        if (!a && !b) return ['', E.centre];
        /* Les eleccions són mútues si coincideixen en l'àmbit; els rebuigs, siguin per al que siguin. */
        const ma = signe === 1 && R.academic.pos.m[q.i][p.i] > 0 ? '•' : '';
        const mb = signe === 1 && R.amistat.pos.m[q.i][p.i] > 0 ? '•' : '';
        const mutu = signe === -1 && m.m[q.i][p.i] > 0 ? '•' : '';
        return [`${a ? `${lletraT}${ma}` : ''}${b ? `${lletraA}${mb}` : ''}${mutu}`, signe === -1 ? E.rebuig : a && b ? E.tots : a ? E.academic : E.amistat];
      }), [p.respost ? m.emeses[p.i] : '–', E.centre]]),
      [[tr('Total'), E.fort], ...gent.map(p => [m.rebudes[p.i], E.centre])], [],
      [signe === 1 ? tr('{t} = per treballar · {a} = per amistat · • = mútua', { t: lletraT, a: lletraA }) : tr('{t} = per treballar · {a} = per amistat · • = mutu', { t: lletraT, a: lletraA })]
    ];
  };

  const via = { xarxa: tr('Ordinador propi'), aqui: tr('Per torns'), paper: tr('Paper') };
  /* Hi són totes, també les de les preguntes que ara no hi compten. */
  const respostes = [
    cap([tr('Nom'), tr('Com'), ...totes.map(q => q.text)]),
    ...gent.filter(p => soc.respostes[p.id]).map(p => {
      const r = soc.respostes[p.id];
      return [[nom(p.i), E.fort], via[r.via] || '', ...totes.map(q => [(r.tries[q.id] || []).map(id => nom(T.index.get(id))).join(', '), E.ajust])];
    })
  ];
  const amplesM = [Math.max(16, taula(1)[0][0][0].length * 0.75), ...T.persones.map(() => 4.6), 6];
  const gentDe = equips?.llista.map(e => perVeure(T, e.map(id => T.index.get(id)), vista.noms));
  return llibre([
    { nom: tr('Resum'), files: resum, amples: [52, 40, 14, 14] },
    { nom: tr('Preguntes'), files: preguntes, amples: [6, 60, 14, 12, 20, 12], fixa: 'A2' },
    { nom: tr('Alumnat'), files: alumnat, amples: [6, 18, 11, 11, 13, 12, 9, 9, ...(ambNeg ? [14, 12] : []), 26, 13, 46, ...aPart.map(() => 38), 90], fixa: 'C2' },
    { nom: tr('Eleccions'), files: taula(1), amples: amplesM, fixa: 'B2' },
    ...(ambNeg ? [{ nom: tr('Rebuigs'), files: taula(-1), amples: amplesM, fixa: 'B2' }] : []),
    { nom: tr('Respostes'), files: respostes, amples: [18, 16, ...totes.map(() => 34)], fixa: 'B2' },
    ...(gentDe ? [{ nom: tr('Equips'), files: [cap(gentDe.map((_, k) => tr('Equip {n}', { n: k + 1 }))), ...Array.from({ length: Math.max(...gentDe.map(e => e.length)) }, (_, r) => gentDe.map(e => (e[r] === undefined ? '' : nom(e[r])))), [], [equips.origen]], amples: gentDe.map(() => 18) }] : [])
  ]);
}

export function baixaFull(d) {
  baixa(llibreDe({ ...d, grups: detectaGrups(d.R.tot) }), `${nomFitxer(d.soc.titol)} · ${tr('sociograma')}.xlsx`);
  avis(tr('Full de càlcul desat a les baixades'));
}
