/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Pas 3: els resultats. A l'esquerra el dibuix, a la dreta la lectura o la fitxa d'una persona. */
import { h, omple, boto, botoIcona, opcions, menu, dialeg, avis, dataCurta, conserva } from './ui.js';
import { icona } from './icones.js';
import * as M from './magatzem.js';
import { AMBITS, FORA, NOMS_TIPUS, calcula, detectaGrups, lectura, perBlocs, consells, esPotLlegir, mutuesEnParaules, esments, forca, fiabilitat, companyia, evolucio, esPositiva, perVeure, clauEquips, equipsActuals, seientsDe, origen } from './domini.js';
import { llistaAmb, tr, trn, trossos } from './idioma.js';
import { espai } from './disposicio.js';
import { Escena, matriu, elementsLlegenda, frase, nomVista, s } from './grafic.js';
import { vistaEquips, projectaEquips } from './vista-equips.js';
import { vistaSeients, projectaSeients } from './vista-seients.js';
import { comEsLlegeix } from './ajuda.js';
import { baixaImatge, copiaImatge, baixaFull, textCompten } from './exporta.js';
import { imprimeixInforme } from './informe.js';
import { desaCopia } from './inici.js';

/* La vista es recorda mentre la pestanya és oberta, també si es recarrega: els noms amagats no han de tornar a sortir sols. */
const VISTES = 'sociograma-vistes';
let vistes = {};
try { vistes = JSON.parse(sessionStorage.getItem(VISTES)) || {}; } catch { /* sense memòria de sessió */ }
const PER_DEFECTE = { tipus: 'diana', ambit: 'tot', signe: 'pos', linies: 'mutues', mapa: 'ambits', ordre: 'grups', sel: null, ressalta: null, noms: true, compara: null, tretes: [] };

/* Sociogrames que el docent ha confirmat que pot mostrar ara. */
const confirmats = new Set();
/* El que es veu ara mateix. En canviar de llengua es torna a pintar sense tornar-ho a preguntar, però només si ja es veia. */
let visible = null;
export const mantePantalla = () => { if (visible) confirmats.add(visible); };
/* El que ha quedat tapat per projectar-ne els equips o els seients: { id, noms, que }. Es recorda encara que es recarregui la pàgina. */
const TAPAT = 'sociograma-tapat';
let tapat = null;
try { tapat = JSON.parse(sessionStorage.getItem(TAPAT)); } catch { /* sense memòria de sessió */ }
function tapa(x) {
  tapat = x;
  try { if (x) sessionStorage.setItem(TAPAT, JSON.stringify(x)); else sessionStorage.removeItem(TAPAT); return true; } catch { return false; }
}

/* Vistes que organitzen la classe, en lloc de dibuixar-la. */
const perOrganitzar = (tipus) => tipus === 'equips' || tipus === 'seients';

const ICONES_PUNT = { ningu: 'fora', una: 'persona', oposades: 'desconnecta', rebuig: 'rebuig', controvertit: 'opostes', sols: 'trencat', preferit: 'estrella', pont: 'pont', tancat: 'pany', 'mes-treball': 'academic', 'mes-amistat': 'amistat', 'rebuig-mutu': 'alerta' };

/* «projectant»: de quin sociograma és la sala oberta, si n'hi ha. */
export function resultats(arrel, soc, { va, desa, projectant, escoltaSala }) {
  if (!Object.keys(soc.respostes).length) {
    omple(arrel, h('section.missatge', null, h('span.segell', icona('diana', 44)), h('h1', tr('Encara no hi ha respostes')), h('p', tr('Quan algú respongui, aquí veuràs el sociograma.')),
      boto(soc.alumnes.length ? tr('Recull les respostes') : tr('Prepara’l'), 'endavant', () => va(`#/${soc.alumnes.length ? 'recull' : 'prepara'}/${soc.id}`), 'primari gran')));
    /* Quan arriba la primera, ja es poden veure. */
    return escoltaSala(() => { if (Object.keys(soc.respostes).length) va(`#/resultats/${soc.id}`); });
  }

  if (!soc.preguntes.some(esPositiva)) {
    omple(arrel, h('section.missatge', null, h('span.segell', icona('llista', 44)), h('h1', tr('Falta una pregunta positiva')), h('p', tr('Els resultats parteixen de les eleccions: cal almenys una pregunta, acadèmica o d’amistat, que demani amb qui sí.')),
      boto(tr('Torna a preparar-lo'), 'enrere', () => va(`#/prepara/${soc.id}`), 'primari gran')));
    return () => {};
  }

  const projectaDe = { equips: (noms) => projectaEquips(soc, noms), seients: (noms) => projectaSeients(soc, noms) };
  /* Amb la sala oberta, o després de projectar els equips o els seients, és fàcil que la classe vegi la pantalla. */
  const projectats = tapat?.id === soc.id;
  if ((projectant || projectats) && !confirmats.has(soc.id)) {
    omple(arrel, h('section.missatge', null, h('span.segell', icona('amaga', 44)), h('h1', tr('La classe veu aquesta pantalla?')), h('p', tr('Els resultats no són per a la classe. Si projectes, apaga abans el projector.')),
      h('div.fila', null, projectats && (tapat.que === 'seients' ? seientsDe(soc, soc.seients?.ambit) : equipsActuals(soc)) ? boto(tapat.que === 'seients' ? tr('Projecta els seients') : tr('Projecta els equips'), 'amplia', () => projectaDe[tapat.que || 'equips'](tapat.noms), 'suau gran') : projectant ? boto(tr('Torna a la sala'), 'enrere', () => va(`#/recull/${projectant}`), 'suau gran') : null,
        boto(tr('Mostra els resultats'), 'diana', () => { if (projectats) tapa(null); confirmats.add(soc.id); va(`#/resultats/${soc.id}`); }, 'primari gran'))));
    return () => {};
  }
  confirmats.delete(soc.id);
  visible = soc.id;

  const v = { ...PER_DEFECTE, ...vistes[soc.id], sel: null, ressalta: null };
  vistes[soc.id] = v;
  /* «tretes»: preguntes que el docent ha deixat fora del recompte per mirar la resta. No s'esborra res. */
  const dibuixen = soc.preguntes.filter(q => q.ambit !== FORA);
  const compten = (tretes) => soc.preguntes.filter(q => !tretes.includes(q.id));
  v.tretes = v.tretes.filter(id => dibuixen.some(q => q.id === id));
  if (!compten(v.tretes).some(esPositiva)) v.tretes = [];
  const nCompten = dibuixen.length - v.tretes.length;
  /* El que s'exporta i es compara és el que es veu, encara que després arribin més respostes. */
  const respostes = { ...soc.respostes };
  const foto = { ...soc, respostes, preguntes: compten(v.tretes) };
  const fets = Object.keys(respostes).length;
  const R = { tot: calcula(foto, 'tot'), academic: calcula(foto, 'academic'), amistat: calcula(foto, 'amistat') };
  /* Per aconsellar companyia o fer equips, un rebuig compta sempre: sigui de l'àmbit que sigui i encara que
     la pregunta no hi compti ara. */
  const tots = v.tretes.length ? calcula({ ...soc, respostes }, 'tot') : R.tot;
  const ambRebuigs = (res) => ({ ...res, neg: tots.neg, hiHaNeg: tots.hiHaNeg });
  const grupsDe = {};
  const grups = () => (grupsDe[v.ambit] ??= detectaGrups(R[v.ambit]));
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
    if (esMapa || perOrganitzar(v.tipus) || !R[v.ambit].hiHaNeg) v.signe = 'pos';
  };

  /* Altres vegades que s'ha passat a la mateixa classe. */
  const ids = new Set(soc.alumnes.map(a => a.id));
  const anteriors = M.llista().filter(x => x.id !== soc.id && Object.keys(x.respostes || {}).length && x.alumnes.filter(a => ids.has(a.id)).length >= 3);
  if (v.compara && !anteriors.some(x => x.id === v.compara)) v.compara = null;

  const eines = h('div.eines');
  const llenç = h('div.llenc');
  const peu = h('div.llegenda');
  const lateral = h('aside.lateral', { 'aria-label': tr('Lectura dels resultats') });
  const escena = new Escena(i => { v.ressalta = null; triaPersona(i === v.sel ? null : i); });

  const canvis = () => {
    if (!v.compara) return null;
    const altra = anteriors.find(x => x.id === v.compara);
    const vell = { ...altra, preguntes: altra.preguntes.filter(q => !v.tretes.includes(q.id)) };
    const e = evolucio(vell, foto, v.ambit);
    /* Si han respost totes dues vegades menys de la meitat, no es compara res: tampoc al dibuix ni a la imatge. */
    return { ...e, vell, mapa: e.prou ? new Map(e.canvis.map(x => [x.i, x])) : null };
  };
  const tancats = () => grups().grups.some(g => g.tancat);
  const pintaLlegenda = (vista) => omple(peu, h('p.frase', frase(vista)), elementsLlegenda(R, { ...vista, viu: true }).map(({ dib, w, t }) => h('span', s('svg', { width: w, height: 18, viewBox: `0 -9 ${w} 18`, 'aria-hidden': 'true' }, dib), t)));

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
  /* Als equips i als seients, diu a la vista de qui és la fitxa oberta. */
  let agafa = null;
  const pintaDibuix = (anima = true) => {
    try { sessionStorage.setItem(VISTES, JSON.stringify(vistes)); } catch { /* sense memòria de sessió */ }
    const [W, H] = mida();
    const c = canvis();
    const vista = { ...v, canvis: c && v.signe === 'pos' ? c.mapa : null, tancats: tancats() };
    llenç.classList.toggle('amb-equips', perOrganitzar(v.tipus));
    llenç.classList.toggle('amb-seients', v.tipus === 'seients');
    llenç.classList.toggle('amb-matriu', v.tipus === 'matriu');
    if (perOrganitzar(v.tipus)) {
      pintat = v.tipus;
      agafa = (v.tipus === 'equips' ? vistaEquips : vistaSeients)(llenç, {
        soc, clau: clauEquips(soc, v.ambit, v.tretes), res: ambRebuigs(R[v.ambit]), grups: grups(), nom, ambNoms: v.noms, sel: v.sel, desa, tria: (i) => { v.sel = i; pintaLateral(); },
        perQue: (i, j) => { const f = forca(R, i, j, 'feta'); return Object.keys(AMBITS).filter(a => f[a] && (v.ambit === 'tot' || v.ambit === a)); },
        /* Tapa tota la finestra i, a sota, els resultats deixen de ser-hi: en tancar-la no se'n veu res sense voler. */
        projecta: () => {
          /* Si no es pot recordar que són tapats, en recarregar la pàgina es veurien davant de la classe. */
          const que = v.tipus;
          if (!tapa({ id: soc.id, noms: v.noms, que }) && M.esDesa()) { tapa(null); avis(que === 'seients' ? tr('El navegador no deixa protegir els resultats mentre projectes. Desa la imatge i projecta-la.') : tr('El navegador no deixa protegir els resultats mentre projectes. Copia els equips i enganxa’ls en un document.'), 'alerta'); return; }
          va(`#/resultats/${soc.id}`);
          projectaDe[que](v.noms);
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
      /* L'ordre és una eina de la taula: va a la cantonada, on no hi ha cap casella. */
      const ordre = h('select.ordre', { 'aria-label': tr('Ordre de la taula'), 'data-f': 'ordre', onchange: e => { v.ordre = e.target.value; pintaDibuix(false); } },
        [['grups', tr('Per grups')], ['az', v.noms ? tr('Pel nom') : tr('Pel número')], ['mes', v.signe === 'neg' ? tr('Per rebuigs') : tr('Per eleccions')]].map(([x, t]) => h('option', { value: x, selected: v.ordre === x }, t)));
      conserva(llenç, () => omple(llenç, ordre, m));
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
    else if (perOrganitzar(v.tipus)) agafa(i);
    else { escena.vista.sel = i; escena.vista.ressalta = v.ressalta; escena.ilumina(i); }
    pintaLateral();
  };

  /* ---------- quines preguntes hi compten ---------- */
  const potTriar = dibuixen.length > 1;
  const posaTretes = (l) => { v.tretes = l; confirmats.add(soc.id); va(`#/resultats/${soc.id}`); };
  const triaPreguntes = () => {
    const caselles = dibuixen.map(q => h('input', { type: 'checkbox', checked: !v.tretes.includes(q.id), onchange: () => mira() }));
    const ara = () => dibuixen.filter((q, k) => !caselles[k].checked).map(q => q.id);
    const nota = h('p.nota');
    const mira = () => {
      const be = compten(ara()).some(esPositiva);
      nota.textContent = !be ? tr('Deixa-hi almenys una pregunta positiva.') : tots.hiHaNeg ? tr('Per als equips i els consells, els rebuigs hi compten sempre.') : '';
      const b = cos.closest('dialog')?.querySelector('.finestra-peu .primari');
      if (b) b.disabled = !be;
    };
    const cos = h('div', null, h('p', tr('Desmarca les que ara no vulguis comptar. No s’esborra cap resposta.')),
      h('ul.tria-preguntes', dibuixen.map((q, k) => h(`li.${q.ambit}${q.signe < 0 ? '.negativa' : ''}`, null, h('label', null, caselles[k], icona(q.ambit, 18), h('span', q.text), h('small', q.signe < 0 ? tr('negativa') : tr('positiva')))))), nota);
    mira();
    dialeg({
      titol: tr('Quines preguntes hi compten?'), cos,
      botons: [
        v.tretes.length ? { text: tr('Compta-les totes'), classe: 'suau', fes: () => { posaTretes([]); } } : null,
        { text: tr('Mostra-ho'), ico: 'fet', classe: 'primari', fes: () => { posaTretes(ara()); } }
      ].filter(Boolean)
    });
  };

  /* ---------- eines ---------- */
  /* Els equips i els seients surten amb les eleccions per treballar, que és per a què es fan gairebé sempre. Si ja se
     n'han fet, es tornen a trobar els últims; i en tornar als dibuixos hi ha l'àmbit que s'hi mirava. S'hi entra sense
     ningú agafat: si no, el primer toc ja canviaria algú de lloc. */
  const canviaVista = (x) => {
    if (perOrganitzar(x) && x !== v.tipus) v.sel = null;
    if (dosAmbits && perOrganitzar(x) && x !== v.tipus) {
      const clau = (x === 'equips' ? equipsActuals(soc) : seientsDe(soc, soc.seients?.ambit)) && soc[x].ambit;
      const ultim = clau && clau.split(' ')[0];
      if (!perOrganitzar(v.tipus)) v.abans = v.ambit;
      v.ambit = clau && clauEquips(soc, ultim, v.tretes) === clau ? ultim : 'academic';
    } else if (!perOrganitzar(x) && v.abans) {
      v.ambit = v.abans;
      v.abans = null;
    }
    v.tipus = x;
    v.ressalta = null;
  };
  /* La barra ha de cabre en una fila. Si les paraules són llargues, s'estreny; i si encara no hi cap, sense les icones de les vistes. */
  const encabeix = () => {
    eines.classList.remove('justa', 'sense-icones');
    if (document.documentElement.classList.contains('estret')) return;
    for (const c of ['justa', 'sense-icones']) if (eines.lastElementChild?.offsetTop > eines.offsetTop + 12) eines.classList.add(c);
  };
  const pintaEines = () => { conserva(eines, omplEines); encabeix(); };
  const omplEines = () => {
    const tipus = opcions(tr('Vista'), [
      { v: 'diana', text: nomVista('diana'), ico: 'diana', titol: tr('Qui rep més eleccions i qui no en rep cap') },
      { v: 'grups', text: nomVista('grups'), ico: 'grups', titol: tr('Quins grups hi ha i qui els uneix') },
      ...(dosAmbits || hiHaNeg ? [{ v: 'mapa', text: nomVista('mapa'), ico: 'mapa', titol: tr('Compara dos aspectes alhora') }] : []),
      { v: 'matriu', text: nomVista('matriu'), ico: 'matriu', titol: tr('Qui ha triat qui') },
      { v: 'equips', text: nomVista('equips'), ico: 'equips', titol: tr('Proposta d’equips de treball') },
      { v: 'seients', text: nomVista('seients'), ico: 'seients', titol: tr('Proposta de plànol de la classe') }
    ], v.tipus, x => { canviaVista(x); tot(); }, 'vistes');

    const filtres = [];
    const esMapa = v.tipus === 'mapa';
    if (esMapa && dosAmbits && hiHaNeg) {
      filtres.push(opcions(tr('Què es compara'), [{ v: 'ambits', text: tr('Treball i amistat') }, { v: 'signes', text: tr('Eleccions i rebuigs') }], v.mapa, x => { v.mapa = x; tot(); }));
    }
    if (dosAmbits && !(esMapa && v.mapa === 'ambits')) {
      filtres.push(opcions(tr('Àmbit'), [{ v: 'tot', text: tr('Tots dos') }, { v: 'academic', text: AMBITS.academic.nom, ico: 'academic', classe: 'academic' }, { v: 'amistat', text: AMBITS.amistat.nom, ico: 'amistat', classe: 'amistat' }].filter(o => !esMapa || R[o.v].hiHaNeg), v.ambit, x => { v.ambit = x; tot(); }));
    }
    const rebuigs = R[v.ambit].hiHaNeg ? [{ v: 'neg', text: tr('Rebuigs'), titol: tr('Les respostes a les preguntes negatives'), classe: 'rebuig' }] : [];
    if (v.tipus === 'matriu' && rebuigs.length) filtres.push(opcions(tr('Què es veu'), [{ v: 'pos', text: tr('Eleccions') }, ...rebuigs], v.signe, x => { v.signe = x; tot(); }));
    if (v.tipus === 'diana' || v.tipus === 'grups') {
      filtres.push(opcions(tr('Què es veu'), [{ v: 'mutues', text: tr('Mútues'), titol: tr('Només les eleccions mútues') }, { v: 'totes', text: tr('Totes'), titol: tr('Totes les eleccions, amb fletxa') }, ...rebuigs], v.signe === 'neg' ? 'neg' : v.linies, x => {
        const signe = x === 'neg' ? 'neg' : 'pos';
        const canvia = signe !== v.signe;
        v.signe = signe;
        if (signe === 'pos') v.linies = x;
        if (canvia) tot(); else pintaDibuix(false);
      }));
    }

    const exporta = boto(tr('Exporta'), 'baixa', null, 'primari');
    const dades = () => {
      const c = canvis();
      const equips = equipsActuals(soc) && { llista: equipsActuals(soc), origen: origen(soc, soc.equips.ambit) };
      return { soc: { ...foto, titol: soc.titol, seients: soc.seients }, totes: soc.preguntes, equips, R, amb: ambRebuigs(R.tot), grups: grups(), noms: noms(), vista: { ...v, tancats: tancats(), canvis: c && v.signe === 'pos' ? c.mapa : null, desDe: c?.vell.titol || tr('Sense títol'), compten: v.tretes.length ? [nCompten, dibuixen.length] : null } };
    };
    const potImatge = v.tipus !== 'equips';
    omple(eines, tipus, h('div.filtres', filtres), h('div.accions', null,
      anteriors.length ? menu(botoIcona(tr('Compara amb una altra vegada'), 'historia', null, v.compara ? 'actiu' : ''), [
        ...anteriors.slice(0, 6).map(x => ({ ico: v.compara === x.id ? 'fet' : 'historia', text: x.titol || tr('Sense títol'), peu: dataCurta(x.creat), fes: () => { v.compara = v.compara === x.id ? null : x.id; v.signe = 'pos'; tot(); } })),
        v.compara ? { ico: 'tanca', text: tr('Deixa de comparar'), fes: () => { v.compara = null; tot(); } } : null
      ]) : null,
      potTriar ? botoIcona(tr('Tria quines preguntes hi compten'), 'tria', triaPreguntes, v.tretes.length ? 'actiu' : '', { 'data-f': 'tria' }) : null,
      botoIcona(v.noms ? tr('Amaga els noms') : tr('Mostra els noms'), v.noms ? 'veu' : 'amaga', () => { v.noms = !v.noms; tot(false); }, v.noms ? '' : 'actiu', { 'data-f': 'noms' }),
      botoIcona(tr('Com es llegeix'), 'ajuda', () => comEsLlegeix(hiHaNeg, potTriar)),
      menu(exporta, [
        potImatge ? { ico: 'copia', text: tr('Copia la imatge'), peu: tr('Per enganxar-la en un document'), fes: () => copiaImatge(dades()) } : null,
        potImatge ? { ico: 'imatge', text: tr('Imatge PNG'), fes: () => baixaImatge(dades(), 'png') } : null,
        potImatge ? { ico: 'imatge', text: tr('Imatge SVG'), peu: tr('S’amplia sense perdre qualitat'), fes: () => baixaImatge(dades(), 'svg') } : null,
        potImatge ? { separa: true } : null,
        { ico: 'informe', text: tr('Informe'), peu: tr('Per imprimir o desar en PDF'), fes: () => imprimeixInforme(dades()) },
        { ico: 'full', text: tr('Full de càlcul'), peu: tr('Excel o Google Sheets'), fes: () => baixaFull(dades()) },
        { separa: true },
        { ico: 'desa', text: tr('Còpia completa'), peu: tr('Amb els noms i les respostes, per obrir-la en un altre ordinador'), fes: () => desaCopia(soc) }
      ])));
  };

  /* ---------- lateral ---------- */
  const persona = (i, extra) => h('button.qui', { type: 'button', translate: 'no', onclick: () => { v.ressalta = null; triaPersona(i); } }, nom(i), extra ? (extra instanceof Node ? extra : h('small', extra)) : null);
  const llistaPersones = (l, rang) => h('div.quins', (rang ? l : perNom(l)).map(i => persona(i)));

  /* Un punt per cada pregunta: diu per a què es trien i com n'és de fort el vincle. */
  const punts = (i, j, sentit) => {
    const f = forca(R, i, j, sentit);
    const l = Object.keys(AMBITS).filter(a => f[a] && (v.ambit === 'tot' || v.ambit === a));
    return h('span.vincle', { role: 'img', 'aria-label': l.map(a => (R[a].preguntes.pos.length > 1 ? tr('{ambit}, {n} de {total} preguntes', { ambit: AMBITS[a].per, n: f[a], total: R[a].preguntes.pos.length }) : AMBITS[a].per)).join('; ') }, l.map(a => Array.from({ length: f[a] }, () => h(`i.${a}`))));
  };
  /* Si el docent ha deixat preguntes fora del recompte, es diu sempre: a la lectura i a cada fitxa. */
  const avisTria = () => (v.tretes.length ? h('p.fiable.alt', null, icona('tria', 17), h('span', `${textCompten([nCompten, dibuixen.length])}. `, h('button.enllac', { type: 'button', onclick: () => posaTretes([]) }, tr('Compta-les totes')))) : null);
  const total = (i, j, sentit) => { const f = forca(R, i, j, sentit); return (v.ambit === 'amistat' ? 0 : f.academic) + (v.ambit === 'academic' ? 0 : f.amistat); };

  const pintaLectura = () => {
    const res = R[v.ambit];
    /* Amb menys de mitja classe es veu el recompte, però cap conclusió: ni grups, ni punts, ni consells. */
    const llegible = esPotLlegir(res);
    const blocs = perBlocs(lectura(foto, res, grups(), ambRebuigs(res))).map(b => ({ ...b, files: b.punts.map(pintaPunt) }));
    if (llegible && v.ambit === 'tot') blocs.find(b => b.clau === 'forts').files.push(...aPart.map(pintaEsments));
    const nGrups = grups().grups.length;
    const xifra = (n, t, titol) => h('div', { title: titol }, h('strong', n), h('span', t));
    const c = canvis();
    omple(lateral,
      h('div.xifres', null,
        xifra(`${res.participacio.fets}/${res.participacio.total}`, trn(res.participacio.fets, 'ha respost', 'han respost')),
        xifra(llegible ? tr('{n} %', { n: res.correspostes.pct }) : '–', tr('eleccions mútues'), tr('De totes les eleccions, quantes són mútues')),
        xifra(llegible ? nGrups : '–', trn(nGrups, 'grup', 'grups'), tr('Grups que surten sols de les eleccions'))),
      llegible ? h('p.nota', `${mutuesEnParaules(res.correspostes.pct)} ${tr('Serveix per comparar la classe amb ella mateixa més endavant.')}`) : null,
      avisTria(),
      fiabilitat(res).map(a => h(`p.fiable${a.nivell === 'alt' ? '.alt' : ''}`, icona(a.nivell === 'alt' ? 'alerta' : 'info', 17), h('span', a.text, a.falten && !soc.exemple ? [' ', h('a', { href: `#/recull/${soc.id}` }, trn(a.falten, 'Recull-la', 'Recull-les'))] : null))),
      c ? pintaCanvis(c) : null,
      blocs.filter(b => b.files.length).map(b => h('section.bloc', null, h('h3', b.titol), h('div.punts', b.files))),
      !llegible || blocs.some(b => b.files.length) ? null : h('p.nota', tr('No hi ha res que destaqui.')));
  };

  const pintaPunt = (p) => {
    const d = h('details.punt', { name: 'lectura', class: p.clau },
      h('summary', null, h('span.punt-ico', icona(ICONES_PUNT[p.clau], 18)), h('span.punt-titol', p.titol), h('span.punt-n', p.parelles ? p.parelles.length : p.grups ? p.grups.length : p.qui.length), icona('avall', 16)),
      p.parelles ? h('div.parelles', p.parelles.map(([a, b]) => h('div.quins', null, persona(a), icona(p.sentit ? 'endavant' : 'trencat', 15), persona(b))))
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
  };
  const negretes = (l, mes) => llistaAmb([...l.map(i => h('strong', { translate: 'no' }, nom(i))), mes].filter(Boolean));

  /* Una pregunta de qualitats: qui hi surt més. Si algú que ningú no ha triat hi destaca, és una porta d'entrada al grup. */
  const pintaEsments = ({ q, qui, rebudes }) => {
    const oblidats = perNom(qui.filter(i => !R.tot.persones[i].rebudes));
    return h('details.punt', { name: 'lectura' },
      h('summary', null, h('span.punt-ico', icona('xat', 18)), h('span.punt-titol', q.text), h('span.punt-n', qui.length), icona('avall', 16)),
      qui.length ? h('div.quins', qui.map(i => persona(i, rebudes[i]))) : null,
      h('p', !qui.length ? tr('Ningú no hi destaca: caldria sortir-hi tres vegades com a mínim, i més del que passaria per atzar.') : trn(qui.length, 'Hi surt més vegades del que passaria per atzar. No compta al dibuix.', 'Hi surten més vegades del que passaria per atzar. No compta al dibuix.')),
      oblidats.length ? h('p.fes', icona('idea', 17), h('span', trossos(trn(oblidats.length, '{noms} no rep cap elecció, però aquí sí que hi pensen: és una bona porta d’entrada al grup.', '{noms} no reben cap elecció, però aquí sí que hi pensen: és una bona porta d’entrada al grup.'), { noms: negretes(oblidats) }))) : null);
  };

  const pintaCanvis = ({ vell, canvis: llista, comuns, prou, tothom, abans, ara }) => {
    const titol = h('h2', icona('historia', 18), tr('Des de «{titol}»', { titol: vell.titol || tr('Sense títol') }));
    if (!prou) return h('section.canvis', null, titol, h('p', tr('Encara no es pot comparar: cal que almenys mitja classe hagi respost totes dues vegades.')));
    const amunt = llista.filter(x => x.dif >= 2).sort((a, b) => b.dif - a.dif);
    const avall = llista.filter(x => x.dif <= -2).sort((a, b) => a.dif - b.dif);
    const entren = llista.filter(x => x.abans === 0 && x.ara > 0);
    const surten = llista.filter(x => x.abans > 0 && x.ara === 0);
    const firma = (x) => x.preguntes.filter(q => q.ambit !== FORA).map(q => `${q.ca ?? q.text}|${q.ambit}|${q.signe}|${q.max}`).join();
    const fila = (t, l, extra) => (l.length ? h('div', null, h('h3', t), h('div.quins', l.map(x => persona(x.i, extra?.(x))))) : null);
    return h('section.canvis', null, titol,
      h('p', tr('Eleccions mútues: abans, {abans} %; ara, {ara} %.', { abans, ara })),
      tothom ? null : h('p.fiable', icona('info', 17), h('span', tr('Només es comparen les respostes de les {n} persones que han contestat totes dues vegades.', { n: comuns }))),
      firma(vell) === firma(foto) ? null : h('p.fiable', icona('info', 17), h('span', tr('Les preguntes no són les mateixes: compara-ho amb prudència.'))),
      fila(trn(entren.length, 'Abans ningú no l’havia triat; ara, sí', 'Abans ningú no els havia triat; ara, sí'), entren),
      fila(trn(surten.length, 'Ara ningú no l’ha triat', 'Ara ningú no els ha triat'), surten),
      fila(trn(amunt.length, 'Guanya eleccions', 'Guanyen eleccions'), amunt, x => `+${x.dif}`),
      fila(trn(avall.length, 'Perd eleccions', 'Perden eleccions'), avall, x => `−${-x.dif}`),
      !entren.length && !surten.length && !amunt.length && !avall.length ? h('p', tr('Pocs canvis: cadascú rep una quantitat semblant d’eleccions.')) : null);
  };

  const pintaFitxa = (i) => {
    const res = R[v.ambit];
    const p = res.persones[i];
    const { bones, vigila } = companyia(ambRebuigs(res), i);
    const ambDos = dosAmbits && v.ambit === 'tot';
    const triaren = res.persones.filter(x => res.pos.m[x.i][i] && !p.mutues.includes(x.i)).map(x => x.i);
    const haTriat = res.persones.filter(x => res.pos.m[i][x.i] && !p.mutues.includes(x.i)).map(x => x.i);
    const rebuts = res.persones.filter(x => res.neg.m[x.i][i]).map(x => x.i);
    const fetes = res.persones.filter(x => res.neg.m[i][x.i]).map(x => x.i);
    const queFer = consells(R, res, v.ambit === 'tot' ? aPart : [], i, { bones, vigila });
    const estat = [esPotLlegir(res) && NOMS_TIPUS[p.tipus].curt, !p.respost && tr('No ha respost')].filter(Boolean).join(' · ');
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
      h('div.fitxa-cap', null, h('div', null, h('h2', { translate: 'no' }, nom(i)), h(`p.tipus.${p.tipus}`, estat)), botoIcona(tr('Torna a la lectura'), 'tanca', () => triaPersona(null), 'clar')),
      h('div.xifres', null,
        ambDos || v.ambit === 'academic' ? xifra(R.academic.persones[i].rebudes, trn(R.academic.persones[i].rebudes, 'elecció per treballar', 'eleccions per treballar'), '.academic') : null,
        ambDos || v.ambit === 'amistat' ? xifra(R.amistat.persones[i].rebudes, trn(R.amistat.persones[i].rebudes, 'elecció per amistat', 'eleccions per amistat'), '.amistat') : null,
        !ambDos && v.ambit === 'tot' ? xifra(p.rebudes, trn(p.rebudes, 'elecció', 'eleccions')) : null,
        res.hiHaNeg ? xifra(p.rebuigs, trn(p.rebuigs, 'rebuig', 'rebuigs'), '.rebuig') : null),
      avisTria(),
      queFer.length ? h('section.consell', null, h('h3', icona('idea', 17), tr('Què pots fer')),
        h('ul', queFer.map(c => h('li', trossos(c.text, { noms: negretes(c.noms, c.mes) })))),
        /* Un consell que ve d'un rebuig que ara no es veu a la fitxa s'ha d'explicar. */
        vigila.some(x => !res.neg.m[i][x.j] && !res.neg.m[x.j][i]) ? h('p.nota', tr('Aquí hi compten tots els rebuigs, també els que ara no es veuen.')) : null) : null,
      blocTriats(tr('Es trien mútuament'), p.mutues, 'mutua'),
      blocTriats(tr('L’han triat'), triaren, 'rebuda'),
      blocTriats(tr('Ha triat'), haTriat, 'feta'),
      bloc(tr('Rebuigs que rep'), rebuts, '.neg'),
      bloc(tr('Rebuigs que fa'), fetes, '.neg'),
      esmentat.length ? h('section', null, h('h3', tr('Qualitats')), h('ul.esments', esmentat.map(e => h('li', null, h('span', e.q.text), h('strong', e.rebudes[i]))))) : null,
      resp ? h('details.respostes', null, h('summary', tr('Què ha respost'), icona('avall', 16)), h('ol', preguntes.map(q => h('li', null, h('span', q.text), h('strong', { translate: 'no' }, (resp.tries[q.id] || []).map(id => nom(R.tot.index.get(id))).join(', ') || tr('En blanc')))))) : null));
  };

  const pintaLateral = () => { if (v.sel === null) pintaLectura(); else pintaFitxa(v.sel); lateral.scrollTop = 0; };
  const tot = (anima = true) => { ajustaVista(); pintaEines(); pintaDibuix(anima); pintaLateral(); };

  omple(arrel, h('div.resultats', null, eines, h('section.escenari', null, llenç, peu), lateral));
  let espera;
  let darrera = '';
  const obs = new ResizeObserver(() => {
    encabeix();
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
    noves.lastChild.textContent = trn(n, '{n} resposta nova: actualitza', '{n} respostes noves: actualitza');
  });
  const tecla = (e) => { if (e.key === 'Escape' && v.sel !== null && !document.querySelector('dialog[open]')) triaPersona(null); };
  addEventListener('keydown', tecla);
  return () => { visible = null; deixaSala(); obs.disconnect(); clearTimeout(espera); removeEventListener('keydown', tecla); };
}
