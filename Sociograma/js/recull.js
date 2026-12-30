/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Pas 2: recollir les respostes. Les tres maneres es poden combinar. */
import { h, omple, boto, opcions, menu, dialeg, confirma, avis, copia, campPin, conserva } from './ui.js';
import { icona } from './icones.js';
import * as M from './magatzem.js';
import { netejaRespostes, ordenaPerNom, maxReal, empremta, numeracio, SENSE_LIMIT } from './domini.js';
import { Sala, codiNou } from './connexio.js';
import { adrecaVisible, adrecaSala, codiBonic } from './config.js';
import { renderQrSvg } from './qr.js';
import { queFalta } from './prepara.js';
import { desaCopia } from './inici.js';
import { idioma, idiomaInicial, perTraduir, tr, trn } from './idioma.js';

/* Una sola sala per pestanya: continua oberta encara que es canviï de pantalla o es recarregui. */
const CLAU_SALA = 'sociograma-sala';
let sala = null;
const oients = new Set();

export const salaOberta = (id) => (sala && sala.viva && (!id || sala.soc.id === id) ? sala : null);
export const escoltaSala = (f) => { oients.add(f); return () => oients.delete(f); };
export const avisaCanvi = () => { if (salaOberta()) sala.anuncia(); else oients.forEach(f => f()); };

export function tancaSala() {
  sala?.tanca();
  sala = null;
  try { sessionStorage.removeItem(CLAU_SALA); } catch { /* sense memòria de sessió */ }
}

/* Desa la resposta d'una persona. Retorna null si ha anat bé, 'fet' si ja n'hi havia una i no s'ha demanat de
   substituir-la, o 'error' si no s'ha pogut desar. «versio»: l'empremta del qüestionari que s'ha contestat. */
export function desaResposta(soc, id, tries, via, { clau, substitueix = false, versio = empremta(soc) } = {}) {
  /* Una altra pestanya el pot haver canviat o esborrat fa un moment. Si ja no són les mateixes preguntes, o han tret algú
     dels triats, no es desa: s'ha de tornar a mirar. */
  if (!M.posaAlDia(soc) || empremta(soc) !== versio) return 'error';
  const hiEs = new Set(soc.alumnes.map(a => a.id));
  const net = netejaRespostes(soc, id, tries);
  if (!net || Object.values(tries ?? {}).flat().some(x => !hiEs.has(x))) return 'error';
  const abans = soc.respostes[id];
  if (abans && !substitueix) return 'fet';
  /* La primera resposta diu quin qüestionari s'ha contestat: després encara se'n poden corregir els textos. */
  if (!Object.keys(soc.respostes).length) soc.contestat = versio;
  const quan = new Date().toISOString();
  soc.respostes[id] = { quan, via, tries: net, ...(clau ? { clau } : {}) };
  if (!M.desa(soc)) {
    if (abans) soc.respostes[id] = abans; else delete soc.respostes[id];
    return 'error';
  }
  return soc.respostes[id]?.quan === quan ? null : 'error';
}

function engegaSala(soc) {
  sala = new Sala({
    codi: soc.codi,
    alumnes: () => soc.alumnes.map(a => ({ id: a.id, nom: a.nom, fet: Boolean(soc.respostes[a.id]), clau: soc.respostes[a.id]?.clau, tries: soc.respostes[a.id]?.tries })),
    /* L'alumnat no en rep ni l'àmbit ni el sentit. Les de l'app van també en català, perquè cadascú les llegeixi en la seva llengua. */
    questionari: () => ({ versio: empremta(soc), preguntes: soc.preguntes.map(({ id, text, max, ca }) => ({ id, text, max, ...(ca ? { ca } : {}) })) }),
    rep: (id, tries, clau) => {
      const per = desaResposta(soc, id, tries, 'xarxa', { clau });
      if (per === 'error' && M.esPle()) avis(M.senseLloc(), 'alerta');
      return per;
    },
    canvia: () => oients.forEach(f => f()),
    /* Per torns, la llengua de la pantalla pot ser la de l'alumne que respon. */
    llengua: () => (document.body.classList.contains('torns') ? idiomaInicial() : idioma()),
    aPunt: () => !queFalta(soc)
  });
  sala.soc = soc;
  sala.copia = soc.copia;
  try { sessionStorage.setItem(CLAU_SALA, soc.id); } catch { /* sense memòria de sessió */ }
}

/* Després de recarregar la pàgina, la sala torna a obrir-se amb el mateix codi. */
export function reprenSala(soc) {
  let id = null;
  try { id = sessionStorage.getItem(CLAU_SALA); } catch { /* sense memòria de sessió */ }
  if (!sala && id === soc.id && soc.codi && !queFalta(soc)) engegaSala(soc);
}

const ESTATS = {
  obrint: ['espera', perTraduir('S’està obrint la sala…')],
  oberta: ['fet', perTraduir('Sala oberta')],
  reconnectant: ['espera', perTraduir('S’està recuperant la connexió…')],
  'sense-xarxa': ['sensexarxa', perTraduir('Sense connexió. Es torna a provar…')],
  ocupada: ['alerta', perTraduir('Aquest codi ja és obert en una altra pestanya')],
  tancada: ['pany', perTraduir('Sala tancada')]
};

let manera = 'xarxa';
/* El full de paper que s'està passant i encara no s'ha desat: es conserva encara que es torni a pintar la pantalla. */
let aMig = {};
const escrit = () => Object.values(aMig.textos ?? {}).some(t => t.trim());

export function recull(arrel, soc, { desa, va, torns }) {
  const falta = queFalta(soc);
  if (falta) {
    omple(arrel, h('section.missatge', null, h('span.segell', icona('llista', 44)), h('h1', tr('Encara no és a punt')), h('p', falta), boto(tr('Torna a preparar-lo'), 'enrere', () => va(`#/prepara/${soc.id}`), 'primari gran')));
    return () => {};
  }
  const gent = ordenaPerNom(soc.alumnes);
  const quadre = h('section.quadre');
  const seguiment = h('aside.seguiment');

  /* ---------- seguiment de la classe ---------- */
  const comptador = h('strong');
  const deQuants = h('span');
  const tros = h('i');
  const barra = h('div.barra', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': gent.length, 'aria-label': tr('Respostes') }, tros);
  const tots = h('p.tots', icona('fet', 18), tr('Ja ha respost tothom!'));
  const mira = boto(tr('Mira els resultats'), 'diana', () => va(`#/resultats/${soc.id}`), 'gran');
  const fila = (a, estat) => {
    const etiqueta = h('button', { type: 'button', class: estat, title: { fet: tr('Ha respost'), ara: tr('Està responent') }[estat] || tr('Encara no ha respost') }, estat === 'fet' ? icona('fet', 14) : null, h('span', a.nom));
    const opcio = {
      fet: { ico: 'esborra', text: tr('Esborra la resposta'), peu: tr('Podrà tornar a respondre'), classe: 'perill', fes: async () => {
        if (!(await confirma(tr('Esborra la resposta'), tr('{nom} podrà tornar a respondre.', { nom: a.nom }), tr('Esborra')))) return;
        delete soc.respostes[a.id];
        desa(true);
        salaOberta(soc.id)?.oblida(a.id);
        pintaSeguiment();
        if (manera === 'paper' && (!actual || actual.id === a.id)) { aMig = {}; pintaQuadre(); }
      } },
      ara: { ico: 'torna', text: tr('Allibera el nom'), peu: tr('Si l’ha triat algú altre per error'), fes: () => salaOberta(soc.id)?.oblida(a.id) }
    }[estat];
    return h('li', { 'data-estat': estat }, opcio ? menu(etiqueta, [opcio]) : etiqueta);
  };
  const files = h('ul.gent', { translate: 'no' }, gent.map(() => h('li')));
  /* Només es refà el nom que canvia: així no es tanca cap menú obert ni es perd el focus dels altres. */
  const pintaSeguiment = () => {
    const fets = gent.filter(a => soc.respostes[a.id]).length;
    comptador.textContent = fets;
    deQuants.textContent = trn(fets, 'de {total} ha respost', 'de {total} han respost', { total: gent.length });
    tros.style.width = `${(100 * fets) / gent.length}%`;
    barra.setAttribute('aria-valuenow', fets);
    gent.forEach((a, i) => {
      const estat = soc.respostes[a.id] ? 'fet' : salaOberta(soc.id)?.responent(a.id) ? 'ara' : 'falta';
      const vella = files.children[i];
      if (vella.dataset.estat === estat) return;
      const nova = fila(a, estat);
      const focus = vella.contains(document.activeElement);
      vella.replaceWith(nova);
      if (focus) nova.querySelector('button').focus();
    });
    marquesPaper();
    tots.hidden = fets < gent.length;
    desades.hidden = !fets && M.esDesa();
    mira.disabled = !fets;
    mira.classList.toggle('primari', fets > 0);
    mira.classList.toggle('suau', !fets);
  };
  /* Les respostes no depenen que l'ordinador continuï obert: ha de quedar clar aquí, que és on es dubta. */
  const desades = h(`p.desades${M.esDesa() ? '' : '.alerta'}`, icona(M.esDesa() ? 'desa' : 'alerta', 17),
    h('span', M.esDesa() ? tr('Queden desades en aquest ordinador.') : tr('Aquest navegador no desa res: si tanques, es perd tot.'), ' ', h('button', { type: 'button', onclick: () => desaCopia(soc) }, tr('Fes-ne una còpia'))));
  omple(seguiment, h('p.marcador', null, comptador, deQuants), barra, files, h('div.seguiment-peu', null, tots, desades, mira));

  /* ---------- cadascú al seu ordinador ---------- */
  const obreSala = () => {
    tancaSala();
    soc.codi = codiNou();
    desa(true);
    engegaSala(soc);
    pintaQuadre();
  };
  const estat = h('p.estat-sala', { role: 'status' });
  const pintaEstat = () => {
    const [ico, t] = ESTATS[sala?.estat || 'tancada'];
    const dins = sala?.connexions.size || 0;
    estat.className = `estat-sala ${sala?.estat || ''}`;
    omple(estat, icona(ico, 18), sala?.estat === 'oberta' && dins ? `${tr(t)} · ${trn(dins, '{n} dispositiu', '{n} dispositius')}` : tr(t));
  };

  const enXarxa = () => {
    const oberta = salaOberta(soc.id);
    if (!oberta) {
      return h('div.explica', null,
        h('ul.pautes', null,
          h('li', icona('ordinadors', 26), h('span', tr('Es mostra un codi i cadascú hi entra des del seu ordinador. Mentre responen, deixa aquesta pàgina oberta.'))),
          h('li', icona('escut', 26), h('span', M.esDesa() ? tr('Les respostes arriben xifrades i es desen només en aquest ordinador. Hi són encara que l’apaguis.') : tr('Les respostes arriben xifrades, però aquest navegador no les pot desar: fes-ne una còpia abans de tancar.'))),
          h('li', icona('historia', 26), h('span', tr('Si avui falta algú, pot respondre un altre dia: només cal tornar a obrir la sala.'))),
          h('li', icona('veu', 26), h('span', tr('Aquesta pantalla es pot projectar: no ensenya cap resposta.')))),
        boto(gent.some(a => soc.respostes[a.id]) ? tr('Torna a obrir la sala') : tr('Obre la sala'), 'endavant', obreSala, 'primari gran'));
    }
    const enllac = adrecaSala(oberta.codi);
    const adreca = adrecaVisible();
    const qr = h('div.qr', { role: 'img', 'aria-label': tr('Codi QR per entrar a la sala') });
    qr.innerHTML = renderQrSvg(enllac, '#2b1b3d', '#ffffff');
    pintaEstat();
    return h('div.sala', null,
      h('div.sala-dades', null,
        h('p.sala-pas', tr('Entra a')), h(`p.sala-adreca${adreca.length > 18 ? '.llarga' : ''}`, { translate: 'no' }, adreca.split(/(?<=\/)/).flatMap(t => [h('span', t), h('wbr')])),
        h('p.sala-pas', tr('i escriu el codi')), h('p.sala-codi', { translate: 'no' }, codiBonic(oberta.codi))),
      qr,
      h('div.sala-peu', null, estat, h('div.fila', null,
        boto(tr('Copia l’enllaç'), 'enllac', () => copia(enllac, tr('Enllaç copiat. El pots enganxar a Classroom.')), 'suau'),
        boto(tr('Tanca la sala'), 'pany', async () => {
          const falten = gent.filter(a => !soc.respostes[a.id]).length;
          if (!(await confirma(tr('Tanca la sala'), [M.esDesa() ? tr('Les respostes que han arribat es queden desades.') : tr('Aquest navegador no desa res: fes una còpia de les respostes abans de tancar la pàgina.'), falten ? trn(falten, 'En falta {n}: qui no ha respost ho pot fer un altre dia, si tornes a obrir la sala.', 'En falten {n}: qui no ha respost ho pot fer un altre dia, si tornes a obrir la sala.') : ''].join(' '), tr('Tanca-la'), 'primari'))) return;
          tancaSala();
          pintaQuadre();
          pintaSeguiment();
        }, 'suau'))));
  };

  /* ---------- per torns ---------- */
  const comencaTorns = async () => {
    const { camp, fila: filaPin } = campPin();
    const pin = await dialeg({
      titol: tr('Tria un PIN per sortir-ne'), classe: 'petita',
      cos: h('div', null, h('p', tr('Així ningú no podrà veure els resultats mentre l’ordinador passa de mà en mà.')), filaPin, h('p.nota', tr('Si te n’oblides, es desbloqueja sol al cap de 4 hores.'))),
      botons: [{ text: tr('Cancel·la'), valor: null, classe: 'suau' }, { text: tr('Comença'), classe: 'primari', fes: () => { if (camp.value.length === 4) return camp.value; camp.focus(); avis(tr('El PIN té quatre xifres')); return false; } }]
    });
    if (pin) torns(pin);
  };
  const perTorns = () => h('div.explica', null,
    h('ul.pautes', null,
      h('li', icona('torns', 26), h('span', tr('Cadascú tria el seu nom, respon i passa l’ordinador a la persona següent.'))),
      h('li', icona('pany', 26), h('span', tr('Els resultats queden protegits amb un PIN que tries tu.'))),
      h('li', icona('sensexarxa', 26), h('span', tr('Funciona encara que caigui internet i serveix per a qui no s’ha pogut connectar.')))),
    boto(tr('Comença'), 'endavant', comencaTorns, 'primari gran'));

  /* ---------- en paper ---------- */
  const numDe = new Map(numeracio(soc).map((id, i) => [id, i + 1]));
  const perNumero = [...gent].sort((a, b) => numDe.get(a.id) - numDe.get(b.id));
  const numeros = new Map(perNumero.map(a => [String(numDe.get(a.id)), a]));
  const minuscules = (t) => t.normalize('NFC').trim().toLowerCase();
  const sensAccents = (t) => minuscules(t).normalize('NFD').replace(/\p{M}/gu, '');
  /* Primer, el nom exacte; després, sense comptar els accents, i, al final, el començament del nom. */
  const busca = (t) => [
    x => minuscules(x.nom) === minuscules(t),
    x => sensAccents(x.nom) === sensAccents(t),
    x => sensAccents(x.nom).startsWith(sensAccents(t))
  ].map(f => gent.filter(f)).find(l => l.length) || [];
  const llegeix = (text, jo) => {
    const trossos = text.split(/[,;]+/).map(t => t.trim()).filter(Boolean).flatMap(t => (busca(t).length ? [t] : t.split(/\s+(?=\d)|(?<=\d)\s+/)));
    return trossos.map(t => {
      const c = numeros.has(t) ? [numeros.get(t)] : busca(t);
      if (c.length !== 1) return { t, error: c.length ? tr('n’hi ha més d’un, escriu-ne el número') : tr('no hi és') };
      return c[0].id === jo.id ? { t, error: tr('és la mateixa persona') } : { a: c[0] };
    });
  };
  let actual = null;
  let marquesPaper = () => {};
  /* «veu»: la resposta desada que s'ha demanat de veure. Si en canvia, s'ha de tornar a demanar. */
  const resposta = (id) => (soc.respostes[id] ? JSON.stringify(soc.respostes[id].tries) : '');
  const enPaper = () => {
    /* Es continua amb qui s'estava passant. La resposta de qui ja ha respost no s'obre si no es demana a la llista de noms:
       la pantalla es pot estar projectant. */
    const id = actual?.id || (aMig.soc === soc.id && aMig.id);
    const potSer = !soc.respostes[id] || (aMig.id === id && (aMig.veu === resposta(id) || escrit()));
    actual = (potSer && gent.find(a => a.id === id)) || perNumero.find(a => !soc.respostes[a.id]) || null;
    const tria = perNumero.map(a => h('option', { value: a.id, selected: a === actual }));
    marquesPaper = () => perNumero.forEach((a, i) => { tria[i].textContent = `${numDe.get(a.id)}. ${a.nom}${soc.respostes[a.id] ? ' ✓' : ''}`; });
    marquesPaper();
    const cap = h('div.paper-cap', null,
      h('label.qui', null, h('span', tr('Respostes de')), h('select', { translate: 'no', onchange: e => { actual = gent.find(a => a.id === e.target.value); aMig = { soc: soc.id, id: actual.id, textos: {}, veu: resposta(actual.id) }; pintaQuadre(); } }, actual ? null : h('option', { value: '', selected: true }), tria)),
      boto(tr('Imprimeix el full'), 'imprimeix', () => {
        /* Un cop imprès, els números ja no canvien encara que s'hi afegeixi algú. */
        if (soc.numeros?.length !== numDe.size) { soc.numeros = numeracio(soc); desa(true); }
        imprimeixFull(soc, perNumero.map(a => [numDe.get(a.id), a.nom]));
      }, 'suau'));
    if (!actual) return h('div.paper', null, cap, h('p.tots', icona('fet', 18), tr('Ja ha respost tothom!')));
    /* La resposta i les preguntes que hi havia en obrir el full: si en desar-la han canviat, es pregunta o es torna a mirar. */
    const previa = soc.respostes[actual.id];
    const versio = empremta(soc);
    if (aMig.soc !== soc.id || aMig.id !== actual.id) aMig = { soc: soc.id, id: actual.id, textos: {} };
    const camps = soc.preguntes.map((q, i) => {
      const max = maxReal(q, gent.length);
      const surt = h('p.llegit', { id: `llegit-${q.id}`, translate: 'no', 'aria-live': 'polite' });
      const camp = h('input.camp', { id: `camp-${q.id}`, type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: max === 1 ? '4' : '4, 12, 7', 'aria-describedby': `llegit-${q.id}` });
      const mira = () => {
        const l = llegeix(camp.value, actual);
        const ids = [...new Set(l.filter(x => x.a).map(x => x.a.id))];
        const massa = ids.length > max;
        omple(surt, l.map(x => (x.a ? h('span', x.a.nom) : h('span.error', `${x.t}: ${x.error}`))), massa ? h('span.error', tr('màxim {n}', { n: max })) : null);
        return { ids, be: !massa && l.every(x => x.a) };
      };
      camp.addEventListener('input', () => { aMig.textos[q.id] = camp.value; mira(); });
      camp.value = aMig.textos[q.id] ?? ((aMig.veu === resposta(actual.id) && previa?.tries[q.id]) || []).map(id => numDe.get(id)).join(', ');
      mira();
      return { q, camp, mira, fila: h('li', null, h('label', { for: `camp-${q.id}` }, h('span.num', i + 1), q.text), camp, surt) };
    });
    const guardaPaper = async () => {
      const l = camps.map(c => ({ id: c.q.id, ...c.mira() }));
      const mal = l.findIndex(x => !x.be);
      if (mal >= 0) { camps[mal].camp.focus(); avis(tr('Revisa la pregunta {n}', { n: mal + 1 }), 'alerta'); return; }
      M.posaAlDia(soc);
      const ara = soc.respostes[actual.id];
      /* Cap resposta no en substitueix una de diferent sense preguntar-ho. */
      if (!ara || l.some(x => String(x.ids) !== String(ara.tries[x.id]))) {
        const nova = ara && ara.quan !== previa?.quan;
        if (ara && !(await confirma(tr('{nom} ja ha respost', { nom: actual.nom }), nova ? tr('Mentre hi escrivies, ha arribat la seva resposta des d’un altre ordinador. Vols canviar-la per la del paper?') : tr('Vols canviar la resposta desada per la que acabes d’escriure?'), tr('Canvia-la')))) { if (nova) { aMig = {}; pintaQuadre(); } return; }
        const per = desaResposta(soc, actual.id, Object.fromEntries(l.map(x => [x.id, x.ids])), 'paper', { substitueix: true, versio });
        salaOberta(soc.id)?.anuncia();
        pintaSeguiment();
        if (per) { avis(M.esPle() ? M.senseLloc() : tr('No s’ha pogut desar. Torna-ho a provar.'), 'alerta'); return; }
      }
      aMig = {};
      const i = perNumero.indexOf(actual);
      actual = [...perNumero.slice(i + 1), ...perNumero.slice(0, i)].find(a => !soc.respostes[a.id]) || null;
      pintaQuadre();
      quadre.querySelector('.paper-camps input, .paper select')?.focus();
    };
    camps.forEach((c, i) => c.camp.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (camps[i + 1]) camps[i + 1].camp.focus(); else guardaPaper();
    }));
    return h('div.paper', null, cap,
      h('ol.paper-camps', camps.map(c => c.fila)),
      h('div.fila.paper-peu', null, h('p.nota', tr('Escriu els números del full, separats per comes. També hi pots posar el nom.')), boto(tr('Desa i següent'), 'endavant', guardaPaper, 'primari')));
  };

  const pintaQuadre = () => conserva(quadre, () => {
    omple(quadre,
      opcions(tr('Com respondran'), [
        { v: 'xarxa', text: tr('Cadascú al seu ordinador'), ico: 'ordinadors' },
        { v: 'torns', text: tr('Per torns, en aquest'), ico: 'torns' },
        { v: 'paper', text: tr('En paper'), ico: 'llista' }
      ], manera, v => { manera = v; actual = null; if (!escrit()) aMig = {}; pintaQuadre(); }, 'maneres'),
      manera === 'xarxa' ? enXarxa() : manera === 'torns' ? perTorns() : enPaper());
  });

  omple(arrel, h('div.recull', null, quadre, seguiment));
  pintaQuadre();
  pintaSeguiment();
  const deixaSala = escoltaSala(() => { pintaEstat(); pintaSeguiment(); });
  /* En tornar-hi des d'una altra pantalla, es comença sempre per la sala, que és la que es pot projectar. En canviar de
     llengua, l'adreça és la mateixa i es queda on era. */
  return () => { deixaSala(); if (location.hash !== `#/recull/${soc.id}`) manera = 'xarxa'; };
}

/* ---------- full per imprimir ---------- */

/* gent: [[número, nom], …] */
function imprimeixFull(soc, gent) {
  const zona = document.getElementById('impressio');
  zona.className = 'full-paper';
  omple(zona,
    h('header', null, h('p', soc.titol || tr('Sociograma')), h('p.nom-full', tr('Nom:'), ' ', h('i'))),
    h('p.avis-full', tr('Escriu el número de cada persona que triïs. Si una pregunta no la vols contestar, deixa-la en blanc. Només ho veurà el teu professor o professora.')),
    h('ol.preguntes-full', soc.preguntes.map(q => {
      const lliure = q.max === SENSE_LIMIT;
      return h(lliure ? 'li.lliure' : 'li', null, h('p', q.text, lliure ? h('small', tr('Pots triar tantes persones com vulguis.')) : null),
        lliure ? h('i.linia') : h('div.caixes', Array.from({ length: maxReal(q, gent.length) }, () => h('i'))));
    })),
    h('ul.noms-full', { translate: 'no' }, gent.map(([n, nom]) => h('li', { 'data-n': n }, nom))));
  document.body.dataset.imprimeix = 'full';
  window.print();
}
