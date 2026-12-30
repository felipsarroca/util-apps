/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Pas 3: els resultats. A l'esquerra el dibuix, a la dreta la lectura o la fitxa d'una persona. */
import { h, omple, boto, botoIcona, opcions, menu, avis, dataCurta, conserva } from './ui.js';
import { icona } from './icones.js';
import * as M from './magatzem.js';
import { AMBITS, FORA, NOMS_TIPUS, calcula, detectaGrups, lectura, esments, forca, fiabilitat, companyia, evolucio, esPositiva, perVeure, equipsActuals } from './domini.js';
import { espai } from './disposicio.js';
import { Escena, matriu, elementsLlegenda, s } from './grafic.js';
import { vistaEquips, projectaEquips } from './vista-equips.js';
import { comEsLlegeix } from './ajuda.js';
import { baixaImatge, copiaImatge, baixaFull, imprimeixInforme } from './exporta.js';
import { desaCopia } from './inici.js';

/* La vista es recorda mentre la pestanya és oberta, també si es recarrega: els noms amagats no han de tornar a sortir sols. */
const VISTES = 'sociograma-vistes';
let vistes = {};
try { vistes = JSON.parse(sessionStorage.getItem(VISTES)) || {}; } catch { /* sense memòria de sessió */ }
const PER_DEFECTE = { tipus: 'diana', ambit: 'tot', signe: 'pos', linies: 'mutues', mapa: 'ambits', perGrups: true, sel: null, ressalta: null, noms: true, compara: null };

/* Sociogrames que el docent ha confirmat que pot mostrar ara. */
const confirmats = new Set();
/* El que ha quedat tapat per projectar-ne els equips: { id, noms }. Es recorda encara que es recarregui la pàgina. */
const TAPAT = 'sociograma-tapat';
let tapat = null;
try { tapat = JSON.parse(sessionStorage.getItem(TAPAT)); } catch { /* sense memòria de sessió */ }
function tapa(x) {
  tapat = x;
  try { if (x) sessionStorage.setItem(TAPAT, JSON.stringify(x)); else sessionStorage.removeItem(TAPAT); return true; } catch { return false; }
}

const ICONES_PUNT = { ningu: 'fora', rebuig: 'rebuig', controvertit: 'opostes', sols: 'trencat', preferit: 'estrella', pont: 'pont', tancat: 'pany', 'mes-treball': 'academic', 'mes-amistat': 'amistat', 'rebuig-mutu': 'alerta' };

export function resultats(arrel, soc, { va, desa, projectant, escoltaSala }) {
  if (!Object.keys(soc.respostes).length) {
    omple(arrel, h('section.missatge', null, h('span.segell', icona('diana', 44)), h('h1', 'Encara no hi ha respostes'), h('p', 'Quan algú respongui, aquí veuràs el sociograma.'),
      boto(soc.alumnes.length ? 'Recull les respostes' : 'Prepara’l', 'endavant', () => va(`#/${soc.alumnes.length ? 'recull' : 'prepara'}/${soc.id}`), 'primari gran')));
    return () => {};
  }

  if (!soc.preguntes.some(esPositiva)) {
    omple(arrel, h('section.missatge', null, h('span.segell', icona('llista', 44)), h('h1', 'Falta una pregunta positiva'), h('p', 'Els resultats parteixen de les eleccions: cal almenys una pregunta, acadèmica o d’amistat, que demani amb qui sí.'),
      boto('Torna a preparar-lo', 'enrere', () => va(`#/prepara/${soc.id}`), 'primari gran')));
    return () => {};
  }

  /* Amb la sala oberta, o després de projectar els equips, és fàcil que la classe vegi la pantalla. */
  const projectats = tapat?.id === soc.id;
  if ((projectant || projectats) && !confirmats.has(soc.id)) {
    omple(arrel, h('section.missatge', null, h('span.segell', icona('amaga', 44)), h('h1', 'La classe veu aquesta pantalla?'), h('p', 'Els resultats són només per a tu. Si projectes, apaga abans el projector.'),
      h('div.fila', null, projectats && equipsActuals(soc) ? boto('Projecta els equips', 'amplia', () => projectaEquips(soc, tapat.noms), 'suau gran') : projectant ? boto('Torna a la sala', 'enrere', () => va(`#/recull/${soc.id}`), 'suau gran') : null,
        boto('Mostra els resultats', 'diana', () => { if (projectats) tapa(null); confirmats.add(soc.id); va(`#/resultats/${soc.id}`); }, 'primari gran'))));
    return () => {};
  }
  confirmats.delete(soc.id);

  const R = { tot: calcula(soc, 'tot'), academic: calcula(soc, 'academic'), amistat: calcula(soc, 'amistat') };
  /* Per aconsellar companyia o fer equips, un rebuig compta sempre, sigui de l'àmbit que sigui. */
  const ambRebuigs = (res) => ({ ...res, neg: R.tot.neg, hiHaNeg: R.tot.hiHaNeg });
  /* El que s'exporta i es compara és el que es veu, encara que després arribin més respostes. */
  const respostes = { ...soc.respostes };
  const foto = { ...soc, respostes };
  const fets = Object.keys(respostes).length;
  const grupsDe = {};
  const grups = () => (grupsDe[v.ambit] ??= detectaGrups(R[v.ambit]));
  const v = { ...PER_DEFECTE, ...vistes[soc.id], sel: null, ressalta: null };
  vistes[soc.id] = v;
  /* L'ordre intern és barrejat: amb els noms amagats, els números no segueixen l'ordre alfabètic. */
  const nom = (i) => (v.noms ? R.tot.persones[i].nom : String(i + 1));
  const noms = () => R.tot.persones.map(p => nom(p.i));
  const perNom = (l) => perVeure(R.tot, l, v.noms);
  const dosAmbits = R.academic.hiHaPos && R.amistat.hiHaPos;
  const hiHaNeg = R.tot.hiHaNeg;
  const aPart = esments(foto, R.tot);
  /* La vista ha de ser possible amb les preguntes que hi ha, també la que es recorda d'abans. */
  const ajustaVista = () => {
    if (!dosAmbits) { v.ambit = 'tot'; v.mapa = 'signes'; } else if (!hiHaNeg) v.mapa = 'ambits';
    if (v.tipus === 'mapa' && !dosAmbits && !hiHaNeg) v.tipus = 'diana';
    const esMapa = v.tipus === 'mapa';
    /* «Treball i amistat» compara tots dos àmbits: la lectura del costat també ha de ser la de tots dos.
       I d'un àmbit on no s'ha preguntat cap rebuig no es pot dir que n'hi hagi zero. */
    if (esMapa && (v.mapa === 'ambits' || !R[v.ambit].hiHaNeg)) v.ambit = 'tot';
    if (esMapa || v.tipus === 'equips' || !R[v.ambit].hiHaNeg) v.signe = 'pos';
  };

  /* Altres vegades que s'ha passat a la mateixa classe. */
  const ids = new Set(soc.alumnes.map(a => a.id));
  const anteriors = M.llista().filter(x => x.id !== soc.id && Object.keys(x.respostes || {}).length && x.alumnes.filter(a => ids.has(a.id)).length >= 3);
  if (v.compara && !anteriors.some(x => x.id === v.compara)) v.compara = null;

  const eines = h('div.eines');
  const llenç = h('div.llenc');
  const peu = h('div.llegenda');
  const lateral = h('aside.lateral', { 'aria-label': 'Lectura dels resultats' });
  const escena = new Escena(i => { v.ressalta = null; triaPersona(i === v.sel ? null : i); });

  const canvis = () => {
    if (!v.compara) return null;
    const vell = anteriors.find(x => x.id === v.compara);
    const e = evolucio(vell, foto, v.ambit);
    /* Amb menys de tres persones en comú no es compara res: tampoc al dibuix ni a la imatge. */
    return { ...e, vell, mapa: e.comuns < 3 ? null : new Map(e.canvis.map(x => [x.i, x])) };
  };
  const tancats = () => grups().grups.some(g => g.tancat);
  const pintaLlegenda = (vista) => omple(peu, elementsLlegenda(R, { ...vista, viu: true }).map(({ dib, w, t }) => h('span', s('svg', { width: w, height: 18, viewBox: `0 -9 ${w} 18`, 'aria-hidden': 'true' }, dib), t)));

  /* ---------- dibuix ---------- */
  const mida = () => {
    const w = llenç.clientWidth || 900;
    const alt = llenç.clientHeight || 600;
    const ideal = 940 * Math.min(1.1, Math.max(0.72, Math.sqrt(R.tot.n / 26)));
    const k = Math.min(1.6, Math.max(0.5, Math.min(w / ideal, alt / (ideal * 0.66))));
    const e = espai(R.tot.persones.map(p => p.curt), w / k, alt / k);
    return [Math.round((w * e) / k / 10) * 10, Math.round((alt * e) / k / 10) * 10];
  };
  let pintat = '';
  const pintaDibuix = (anima = true) => {
    try { sessionStorage.setItem(VISTES, JSON.stringify(vistes)); } catch { /* sense memòria de sessió */ }
    const [W, H] = mida();
    const c = canvis();
    const vista = { ...v, canvis: c && v.signe === 'pos' ? c.mapa : null, tancats: tancats() };
    llenç.classList.toggle('amb-equips', v.tipus === 'equips');
    if (v.tipus === 'equips') {
      pintat = 'equips';
      vistaEquips(llenç, {
        soc, ambit: v.ambit, res: ambRebuigs(R[v.ambit]), grups: grups(), nom, ambNoms: v.noms, desa, tria: (i) => { v.sel = i; pintaLateral(); },
        /* Tapa tota la finestra i, a sota, els resultats deixen de ser-hi: en tancar-la no se'n veu res sense voler. */
        projecta: () => {
          /* Si no es pot recordar que són tapats, en recarregar la pàgina es veurien davant de la classe. */
          if (!tapa({ id: soc.id, noms: v.noms }) && M.esDesa()) { tapa(null); avis('El navegador no deixa protegir els resultats mentre projectes. Copia els equips i enganxa’ls en un document.', 'alerta'); return; }
          va(`#/resultats/${soc.id}`);
          projectaEquips(soc, v.noms);
        }
      });
      omple(peu);
      return;
    }
    if (v.tipus === 'matriu') {
      pintat = 'matriu';
      const m = matriu(R, grups(), v, W, H, noms());
      const toca = (e) => { const g = e.target.closest('[data-i]'); if (g) triaPersona(Number(g.dataset.i) === v.sel ? null : Number(g.dataset.i)); };
      m.addEventListener('click', toca);
      m.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toca(e); } });
      conserva(llenç, () => omple(llenç, m));
    } else {
      const nou = pintat !== 'escena';
      if (nou) omple(llenç, escena.svg);
      pintat = 'escena';
      escena.pinta(R, grups(), vista, W, H, { noms: noms(), ordre: perNom(R.tot.persones.map(p => p.i)), anima: anima && !nou });
    }
    pintaLlegenda(vista);
  };

  const triaPersona = (i) => {
    v.sel = i;
    if (v.tipus === 'matriu') pintaDibuix(false);
    else if (v.tipus !== 'equips') { escena.vista.sel = i; escena.vista.ressalta = v.ressalta; escena.ilumina(i); }
    pintaLateral();
  };

  /* ---------- eines ---------- */
  const pintaEines = () => conserva(eines, () => {
    const tipus = opcions('Vista', [
      { v: 'diana', text: 'Diana', ico: 'diana', titol: 'Qui és més triat i a qui no ha triat ningú' },
      { v: 'grups', text: 'Grups', ico: 'grups', titol: 'Quins grups hi ha i qui els uneix' },
      ...(dosAmbits || hiHaNeg ? [{ v: 'mapa', text: 'Mapa', ico: 'mapa', titol: 'Compara dos aspectes alhora' }] : []),
      { v: 'matriu', text: 'Matriu', ico: 'matriu', titol: 'Totes les respostes en una taula' },
      { v: 'equips', text: 'Equips', ico: 'equips', titol: 'Proposta d’equips de treball' }
    ], v.tipus, x => {
      v.tipus = x;
      v.ressalta = null;
      /* Es tornen a trobar els últims equips, encara que mentrestant s'hagi mirat un altre àmbit. */
      if (x === 'equips' && dosAmbits && equipsActuals(soc)) v.ambit = soc.equips.ambit;
      tot();
    }, 'vistes');

    const filtres = [];
    const esMapa = v.tipus === 'mapa';
    if (esMapa && dosAmbits && hiHaNeg) {
      filtres.push(opcions('Què es compara', [{ v: 'ambits', text: 'Treball i amistat' }, { v: 'signes', text: 'Eleccions i rebuigs' }], v.mapa, x => { v.mapa = x; tot(); }));
    }
    if (dosAmbits && !(esMapa && v.mapa === 'ambits')) {
      filtres.push(opcions('Àmbit', [{ v: 'tot', text: 'Tot' }, { v: 'academic', text: AMBITS.academic.nom, ico: 'academic', classe: 'academic' }, { v: 'amistat', text: AMBITS.amistat.nom, ico: 'amistat', classe: 'amistat' }].filter(o => !esMapa || R[o.v].hiHaNeg), v.ambit, x => { v.ambit = x; tot(); }));
    }
    if (R[v.ambit].hiHaNeg && !esMapa && v.tipus !== 'equips') {
      filtres.push(opcions('Sentit', [{ v: 'pos', text: 'Eleccions' }, { v: 'neg', text: 'Rebuigs', classe: 'rebuig' }], v.signe, x => { v.signe = x; tot(); }));
    }
    if ((v.tipus === 'diana' || v.tipus === 'grups') && v.signe === 'pos') {
      filtres.push(opcions('Línies', [{ v: 'mutues', text: 'Mútues', titol: 'Només les que són mútues' }, { v: 'totes', text: 'Totes', titol: 'Totes les eleccions, amb fletxa' }], v.linies, x => { v.linies = x; pintaDibuix(false); }));
    }
    if (v.tipus === 'matriu') filtres.push(opcions('Ordre', [{ v: 'grups', text: 'Per grups' }, { v: 'az', text: v.noms ? 'A–Z' : 'Per número' }], v.perGrups ? 'grups' : 'az', x => { v.perGrups = x === 'grups'; pintaDibuix(false); }));

    const exporta = boto('Exporta', 'baixa', null, 'primari');
    const dades = () => {
      const c = canvis();
      return { soc: { ...foto, titol: soc.titol, equips: soc.equips }, R, grups: grups(), noms: noms(), vista: { ...v, tancats: tancats(), canvis: c && v.signe === 'pos' ? c.mapa : null, desDe: c?.vell.titol || 'Sense títol' } };
    };
    const potImatge = v.tipus !== 'equips';
    omple(eines, tipus, h('div.filtres', filtres), h('div.accions', null,
      anteriors.length ? menu(botoIcona('Compara amb una altra vegada', 'historia', null, v.compara ? 'actiu' : ''), [
        ...anteriors.slice(0, 6).map(x => ({ ico: v.compara === x.id ? 'fet' : 'historia', text: x.titol || 'Sense títol', peu: dataCurta(x.creat), fes: () => { v.compara = v.compara === x.id ? null : x.id; v.signe = 'pos'; tot(); } })),
        v.compara ? { ico: 'tanca', text: 'Deixa de comparar', fes: () => { v.compara = null; tot(); } } : null
      ]) : null,
      botoIcona(v.noms ? 'Amaga els noms' : 'Mostra els noms', v.noms ? 'veu' : 'amaga', () => { v.noms = !v.noms; tot(false); }, v.noms ? '' : 'actiu', { 'data-f': 'noms' }),
      botoIcona('Com es llegeix', 'ajuda', () => comEsLlegeix(hiHaNeg)),
      menu(exporta, [
        potImatge ? { ico: 'copia', text: 'Copia la imatge', peu: 'Per enganxar-la en un document', fes: () => copiaImatge(dades()) } : null,
        potImatge ? { ico: 'imatge', text: 'Imatge PNG', fes: () => baixaImatge(dades(), 'png') } : null,
        potImatge ? { ico: 'imatge', text: 'Imatge SVG', peu: 'S’amplia sense perdre qualitat', fes: () => baixaImatge(dades(), 'svg') } : null,
        potImatge ? { separa: true } : null,
        { ico: 'informe', text: 'Informe', peu: 'Per imprimir o desar en PDF', fes: () => imprimeixInforme(dades()) },
        { ico: 'full', text: 'Full de càlcul', peu: 'Excel o Google Sheets', fes: () => baixaFull(dades()) },
        { separa: true },
        { ico: 'desa', text: 'Còpia completa', peu: 'Per obrir-la en un altre ordinador', fes: () => desaCopia(soc) }
      ])));
  });

  /* ---------- lateral ---------- */
  const persona = (i, extra) => h('button.qui', { type: 'button', translate: 'no', onclick: () => { v.ressalta = null; triaPersona(i); } }, nom(i), extra ? (extra instanceof Node ? extra : h('small', extra)) : null);
  const llistaPersones = (l, rang) => h('div.quins', (rang ? l : perNom(l)).map(i => persona(i)));

  /* Un punt per cada pregunta: diu per a què es trien i com n'és de fort el vincle. */
  const punts = (i, j, sentit) => {
    const f = forca(R, i, j, sentit);
    const l = Object.keys(AMBITS).filter(a => f[a] && (v.ambit === 'tot' || v.ambit === a));
    return h('span.vincle', { role: 'img', 'aria-label': l.map(a => `${AMBITS[a].per}${R[a].preguntes.pos.length > 1 ? `, ${f[a]} de ${R[a].preguntes.pos.length} preguntes` : ''}`).join('; ') }, l.map(a => Array.from({ length: f[a] }, () => h(`i.${a}`))));
  };
  const total = (i, j, sentit) => { const f = forca(R, i, j, sentit); return (v.ambit === 'amistat' ? 0 : f.academic) + (v.ambit === 'academic' ? 0 : f.amistat); };

  const pintaLectura = () => {
    const res = R[v.ambit];
    const punts = lectura(foto, res, grups());
    const nGrups = grups().grups.length;
    const xifra = (n, t, titol) => h('div', { title: titol }, h('strong', n), h('span', t));
    const c = canvis();
    omple(lateral,
      h('div.xifres', null,
        xifra(`${res.participacio.fets}/${res.participacio.total}`, 'han respost'),
        xifra(`${res.correspostes.pct} %`, 'eleccions mútues', 'De totes les eleccions, quantes són mútues'),
        xifra(nGrups, nGrups === 1 ? 'grup' : 'grups', 'Grups que surten sols de les eleccions')),
      fiabilitat(res).map(a => h(`p.fiable${a.nivell === 'alt' ? '.alt' : ''}`, icona(a.nivell === 'alt' ? 'alerta' : 'info', 17), h('span', a.text, a.falten && !soc.exemple ? [' ', h('a', { href: `#/recull/${soc.id}` }, a.falten === 1 ? 'Recull-la' : 'Recull-les')] : null))),
      c ? pintaCanvis(c) : null,
      h('div.punts', punts.map(p => {
        const d = h('details.punt', { name: 'lectura', class: p.clau },
          h('summary', null, h('span.punt-ico', icona(ICONES_PUNT[p.clau], 18)), h('span.punt-titol', p.titol), h('span.punt-n', p.parelles ? p.parelles.length : p.grups ? p.grups.length : p.qui.length), icona('avall', 16)),
          p.parelles ? h('div.parelles', p.parelles.map(([a, b]) => h('div.quins', null, persona(a), icona('trencat', 15), persona(b))))
            : p.grups ? p.grups.map(g => llistaPersones(grups().grups[g].membres)) : llistaPersones(p.qui, p.rang),
          h('p', p.text),
          h('p.fes', icona('idea', 17), h('span', p.accio)));
        d.addEventListener('toggle', () => {
          if (d.open) v.ressalta = p.qui;
          else if (v.ressalta === p.qui) v.ressalta = null;
          else return;
          if (pintat === 'escena') { escena.vista.ressalta = v.ressalta; escena.ilumina(v.sel); }
        });
        return d;
      })),
      punts.length ? null : h('p.nota', 'No hi ha res que destaqui.'),
      v.ambit === 'tot' && aPart.length ? h('div.punts', aPart.map(pintaEsments)) : null);
  };

  /* Una pregunta fora del dibuix: qui hi surt més. Si algú que ningú no ha triat hi destaca, és una porta d'entrada al grup. */
  const pintaEsments = ({ q, qui, rebudes }) => {
    const oblidats = perNom(qui.filter(i => !R.tot.persones[i].rebudes));
    return h('details.punt', { name: 'lectura' },
      h('summary', null, h('span.punt-ico', icona('xat', 18)), h('span.punt-titol', q.text), h('span.punt-n', qui.length), icona('avall', 16)),
      qui.length ? h('div.quins', qui.map(i => persona(i, rebudes[i]))) : null,
      h('p', qui.length ? `${qui.length === 1 ? 'Hi surt' : 'Hi surten'} més vegades del que passaria per atzar. No compta al dibuix.` : 'Ningú no hi surt més vegades del que passaria per atzar.'),
      oblidats.length ? h('p.fes', icona('idea', 17), h('span', h('strong', { translate: 'no' }, oblidats.map(nom).join(', ')), oblidats.length === 1 ? ' no rep cap elecció, però aquí sí que hi pensen: és una bona porta d’entrada al grup.' : ' no reben cap elecció, però aquí sí que hi pensen: és una bona porta d’entrada al grup.')) : null);
  };

  const pintaCanvis = ({ vell, canvis: llista, comuns, tothom, abans, ara }) => {
    const titol = h('h2', icona('historia', 18), `Des de «${vell.titol || 'Sense títol'}»`);
    if (comuns < 3) return h('section.canvis', null, titol, h('p', 'Encara no es pot comparar: cal que almenys tres persones hagin respost totes dues vegades.'));
    const amunt = llista.filter(x => x.dif >= 2).sort((a, b) => b.dif - a.dif);
    const avall = llista.filter(x => x.dif <= -2).sort((a, b) => a.dif - b.dif);
    const entren = llista.filter(x => x.abans === 0 && x.ara > 0);
    const surten = llista.filter(x => x.abans > 0 && x.ara === 0);
    const firma = (x) => x.preguntes.filter(q => q.ambit !== FORA).map(q => `${q.text}|${q.ambit}|${q.signe}|${q.max}`).join();
    const fila = (t, l, extra) => (l.length ? h('div', null, h('h3', t), h('div.quins', l.map(x => persona(x.i, extra?.(x))))) : null);
    return h('section.canvis', null, titol,
      h('p', `Eleccions mútues: abans, ${abans} %; ara, ${ara} %.`),
      tothom ? null : h('p.fiable', icona('info', 17), h('span', `Només es comparen les respostes de les ${comuns} persones que han contestat totes dues vegades.`)),
      firma(vell) === firma(soc) ? null : h('p.fiable', icona('info', 17), h('span', 'Les preguntes no són les mateixes: compara-ho amb prudència.')),
      fila(entren.length === 1 ? 'Abans ningú no l’havia triat; ara, sí' : 'Abans ningú no els havia triat; ara, sí', entren),
      fila(surten.length === 1 ? 'Ara ningú no l’ha triat' : 'Ara ningú no els ha triat', surten),
      fila(amunt.length === 1 ? 'Guanya eleccions' : 'Guanyen eleccions', amunt, x => `+${x.dif}`),
      fila(avall.length === 1 ? 'Perd eleccions' : 'Perden eleccions', avall, x => `−${-x.dif}`),
      !entren.length && !surten.length && !amunt.length && !avall.length ? h('p', 'Pocs canvis: cadascú rep una quantitat semblant d’eleccions.') : null);
  };

  const pintaFitxa = (i) => {
    const res = R[v.ambit];
    const p = res.persones[i];
    const { bones, vigila } = companyia(ambRebuigs(res), i);
    const ambDos = dosAmbits && v.ambit === 'tot';
    const triaren = res.persones.filter(x => res.pos.m[x.i][i] && !p.mutues.includes(x.i)).map(x => x.i);
    const haTriat = res.persones.filter(x => res.pos.m[i][x.i] && !p.mutues.includes(x.i)).map(x => x.i);
    const eviten = res.persones.filter(x => res.neg.m[x.i][i]).map(x => x.i);
    const evita = res.persones.filter(x => res.neg.m[i][x.i]).map(x => x.i);
    const xifra = (n, t, c = '') => h(`div${c}`, null, h('strong', n), h('span', t));
    const bloc = (t, l, c = '') => (l.length ? h(`section${c}`, null, h('h3', t), llistaPersones(l)) : null);
    /* Amb més d'una pregunta en positiu, primer els vincles més forts. */
    const ambPunts = res.preguntes.pos.length > 1;
    const blocTriats = (t, l, sentit) => (!ambPunts || !l.length ? bloc(t, l) : h('section', null, h('h3', t),
      h('div.quins', perNom(l).sort((a, b) => total(i, b, sentit) - total(i, a, sentit)).map(j => persona(j, punts(i, j, sentit))))));
    const resp = respostes[p.id];
    const preguntes = soc.preguntes.filter(q => res.preguntes.pos.includes(q) || res.preguntes.neg.includes(q) || (v.ambit === 'tot' && q.ambit === FORA));
    const esmentat = v.ambit === 'tot' ? aPart.filter(e => e.rebudes[i]) : [];
    omple(lateral, h('div.fitxa', null,
      h('div.fitxa-cap', null, h('div', null, h('h2', { translate: 'no' }, nom(i)), h(`p.tipus.${p.tipus}`, p.respost ? NOMS_TIPUS[p.tipus].curt : `${NOMS_TIPUS[p.tipus].curt} · no ha respost`)), botoIcona('Torna a la lectura', 'tanca', () => triaPersona(null), 'clar')),
      h('div.xifres', null,
        ambDos ? xifra(R.academic.persones[i].rebudes, 'l’han triat per treballar', '.academic') : xifra(p.rebudes, v.ambit === 'tot' ? 'l’han triat' : `l’han triat ${AMBITS[v.ambit].per}`, v.ambit === 'tot' ? '' : `.${v.ambit}`),
        ambDos ? xifra(R.amistat.persones[i].rebudes, 'l’han triat per amistat', '.amistat') : null,
        res.hiHaNeg ? xifra(p.rebuigs, p.rebuigs === 1 ? 'l’evita' : 'l’eviten', '.rebuig') : null),
      blocTriats('Es trien mútuament', p.mutues, 'mutua'),
      blocTriats('L’han triat', triaren, 'rebuda'),
      blocTriats('Ha triat', haTriat, 'feta'),
      bloc('L’eviten', eviten, '.neg'),
      bloc('Evita', evita, '.neg'),
      esmentat.length ? h('section', null, h('h3', 'Fora del dibuix'), h('ul.esments', esmentat.map(e => h('li', null, h('span', e.q.text), h('strong', e.rebudes[i]))))) : null,
      bones.length || vigila.length ? h('section.consell', null, h('h3', icona('idea', 17), 'Per seure o fer equip'),
        bones.length ? h('p', 'Millor a prop: ', h('strong', { translate: 'no' }, bones.slice(0, 3).map(x => nom(x.j)).join(', ')), '.') : null,
        vigila.length ? h('p', 'Millor lluny: ', h('strong', { translate: 'no' }, vigila.slice(0, vigila.length > 5 ? 4 : 5).map(x => nom(x.j)).join(', ')), vigila.length > 5 ? ` i ${vigila.length - 4} més.` : '.') : null) : null,
      resp ? h('details.respostes', null, h('summary', 'Què ha respost', icona('avall', 16)), h('ol', preguntes.map(q => h('li', null, h('span', q.text), h('strong', { translate: 'no' }, (resp.tries[q.id] || []).map(id => nom(R.tot.index.get(id))).join(', ') || 'En blanc'))))) : null));
  };

  const pintaLateral = () => { if (v.sel === null) pintaLectura(); else pintaFitxa(v.sel); lateral.scrollTop = 0; };
  const tot = (anima = true) => { ajustaVista(); pintaEines(); pintaDibuix(anima); pintaLateral(); };

  omple(arrel, h('div.resultats', null, eines, h('section.escenari', null, llenç, peu), lateral));
  let espera;
  let darrera = '';
  const obs = new ResizeObserver(() => {
    const m = mida().join();
    if (m === darrera) return;
    const primer = !darrera;
    darrera = m;
    clearTimeout(espera);
    if (primer) tot(false);
    else espera = setTimeout(() => pintaDibuix(false), 160);
  });
  obs.observe(llenç);
  /* Si mentrestant arriba alguna resposta, s'ofereix d'incorporar-la. */
  const noves = boto('…', 'torna', () => { confirmats.add(soc.id); va(`#/resultats/${soc.id}`); }, 'noves');
  noves.hidden = true;
  arrel.querySelector('.escenari').append(noves);
  const deixaSala = escoltaSala(() => {
    const n = Object.keys(soc.respostes).length - fets;
    noves.hidden = n < 1;
    noves.lastChild.textContent = n === 1 ? '1 resposta nova: actualitza' : `${n} respostes noves: actualitza`;
  });
  const tecla = (e) => { if (e.key === 'Escape' && v.sel !== null && !document.querySelector('dialog[open]')) triaPersona(null); };
  addEventListener('keydown', tecla);
  return () => { deixaSala(); obs.disconnect(); clearTimeout(espera); removeEventListener('keydown', tecla); };
}
