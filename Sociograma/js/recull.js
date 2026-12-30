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

/* Desa la resposta d'una persona. Retorna null si ha anat bé, 'fet' si ja n'hi havia una i no
   s'ha demanat de substituir-la, o 'error' si no s'ha pogut desar. */
export function desaResposta(soc, id, tries, via, { clau, substitueix = false } = {}) {
  const net = netejaRespostes(soc, id, tries);
  if (!net) return 'error';
  /* Una altra pestanya el pot haver canviat o esborrat fa un moment: es parteix del que hi ha desat i només s'hi afegeix la resposta. */
  const desat = M.obre(soc.id);
  if (!desat) return 'error';
  soc.respostes = desat.respostes || {};
  const abans = soc.respostes[id];
  if (abans && !substitueix) return 'fet';
  soc.respostes[id] = { quan: new Date().toISOString(), via, tries: net, ...(clau ? { clau } : {}) };
  if (M.desa({ ...desat, respostes: soc.respostes })) return null;
  if (abans) soc.respostes[id] = abans; else delete soc.respostes[id];
  return 'error';
}

function engegaSala(soc) {
  sala = new Sala({
    codi: soc.codi,
    alumnes: () => soc.alumnes.map(a => ({ id: a.id, nom: a.nom, fet: Boolean(soc.respostes[a.id]), clau: soc.respostes[a.id]?.clau })),
    /* L'alumnat no en rep ni l'àmbit ni el sentit. */
    questionari: () => ({ versio: empremta(soc), preguntes: soc.preguntes.map(q => ({ id: q.id, text: q.text, max: q.max })) }),
    rep: (id, tries, clau) => {
      const per = desaResposta(soc, id, tries, 'xarxa', { clau });
      if (per === 'error') avis(M.SENSE_LLOC, 'alerta');
      return per;
    },
    canvia: () => oients.forEach(f => f())
  });
  sala.soc = soc;
  try { sessionStorage.setItem(CLAU_SALA, soc.id); } catch { /* sense memòria de sessió */ }
}

/* Després de recarregar la pàgina, la sala torna a obrir-se amb el mateix codi. */
export function reprenSala(soc) {
  let id = null;
  try { id = sessionStorage.getItem(CLAU_SALA); } catch { /* sense memòria de sessió */ }
  if (!sala && id === soc.id && soc.codi && !queFalta(soc)) engegaSala(soc);
}

const ESTATS = {
  obrint: ['espera', 'S’està obrint la sala…'],
  oberta: ['fet', 'Sala oberta'],
  reconnectant: ['espera', 'S’està recuperant la connexió…'],
  'sense-xarxa': ['sensexarxa', 'Sense connexió. Es torna a provar…'],
  ocupada: ['alerta', 'Aquest codi ja és obert en una altra pestanya'],
  tancada: ['pany', 'Sala tancada']
};

let manera = 'xarxa';
/* El full de paper que s'està passant i encara no s'ha desat: es conserva encara que es torni a pintar la pantalla. */
let aMig = {};

export function recull(arrel, soc, { desa, va, torns }) {
  const falta = queFalta(soc);
  if (falta) {
    omple(arrel, h('section.missatge', null, h('span.segell', icona('llista', 44)), h('h1', 'Encara no és a punt'), h('p', falta), boto('Torna a preparar-lo', 'enrere', () => va(`#/prepara/${soc.id}`), 'primari gran')));
    return () => {};
  }
  const gent = ordenaPerNom(soc.alumnes);
  const quadre = h('section.quadre');
  const seguiment = h('aside.seguiment');

  /* ---------- seguiment de la classe ---------- */
  const comptador = h('strong');
  const tros = h('i');
  const barra = h('div.barra', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': gent.length, 'aria-label': 'Respostes' }, tros);
  const tots = h('p.tots', icona('fet', 18), 'Ja ha respost tothom!');
  const mira = boto('Mira els resultats', 'diana', () => va(`#/resultats/${soc.id}`), 'gran');
  const fila = (a, estat) => {
    const etiqueta = h('button', { type: 'button', class: estat, title: { fet: 'Ha respost', ara: 'Està responent' }[estat] || 'Encara no ha respost' }, estat === 'fet' ? icona('fet', 14) : null, h('span', a.nom));
    const opcio = {
      fet: { ico: 'esborra', text: 'Esborra la resposta', peu: 'Podrà tornar a respondre', classe: 'perill', fes: async () => {
        if (!(await confirma('Esborra la resposta', `${a.nom} podrà tornar a respondre.`, 'Esborra'))) return;
        delete soc.respostes[a.id];
        desa(true);
        sala?.oblida(a.id);
        pintaSeguiment();
      } },
      ara: { ico: 'torna', text: 'Allibera el nom', peu: 'Si l’ha triat algú altre per error', fes: () => sala?.oblida(a.id) }
    }[estat];
    return h('li', { 'data-estat': estat }, opcio ? menu(etiqueta, [opcio]) : etiqueta);
  };
  const files = h('ul.gent', { translate: 'no' }, gent.map(() => h('li')));
  /* Només es refà el nom que canvia: així no es tanca cap menú obert ni es perd el focus dels altres. */
  const pintaSeguiment = () => {
    const fets = gent.filter(a => soc.respostes[a.id]).length;
    comptador.textContent = fets;
    tros.style.width = `${(100 * fets) / gent.length}%`;
    barra.setAttribute('aria-valuenow', fets);
    gent.forEach((a, i) => {
      const estat = soc.respostes[a.id] ? 'fet' : sala?.responent(a.id) ? 'ara' : 'falta';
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
    h('span', M.esDesa() ? 'Queden desades en aquest ordinador. ' : 'Aquest navegador no desa res: si tanques, es perd tot. ', h('button', { type: 'button', onclick: () => desaCopia(soc) }, 'Fes-ne una còpia')));
  omple(seguiment, h('p.marcador', null, comptador, h('span', `de ${gent.length} han respost`)), barra, files, h('div.seguiment-peu', null, tots, desades, mira));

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
    omple(estat, icona(ico, 18), sala?.estat === 'oberta' && dins ? `Sala oberta · ${dins} ${dins === 1 ? 'dispositiu' : 'dispositius'}` : t);
  };

  const enXarxa = () => {
    if (!salaOberta(soc.id)) {
      return h('div.explica', null,
        h('ul.pautes', null,
          h('li', icona('ordinadors', 26), h('span', 'Es mostra un codi i cadascú hi entra des del seu ordinador. Mentre responen, deixa aquesta pàgina oberta.')),
          h('li', icona('escut', 26), h('span', M.esDesa() ? 'Les respostes arriben xifrades i es desen només en aquest ordinador. Hi són encara que l’apaguis.' : 'Les respostes arriben xifrades, però aquest navegador no les pot desar: fes-ne una còpia abans de tancar.')),
          h('li', icona('historia', 26), h('span', 'Si avui falta algú, pot respondre un altre dia: només cal tornar a obrir la sala.')),
          h('li', icona('veu', 26), h('span', 'Aquesta pantalla es pot projectar: no ensenya cap resposta.'))),
        boto(gent.some(a => soc.respostes[a.id]) ? 'Torna a obrir la sala' : 'Obre la sala', 'endavant', obreSala, 'primari gran'));
    }
    const enllac = adrecaSala(soc.codi);
    const adreca = adrecaVisible();
    const qr = h('div.qr', { role: 'img', 'aria-label': 'Codi QR per entrar a la sala' });
    qr.innerHTML = renderQrSvg(enllac, '#2b1b3d', '#ffffff');
    pintaEstat();
    return h('div.sala', null,
      h('div.sala-dades', null,
        h('p.sala-pas', 'Entra a'), h(`p.sala-adreca${adreca.length > 18 ? '.llarga' : ''}`, { translate: 'no' }, adreca.split(/(?<=\/)/).flatMap(t => [h('span', t), h('wbr')])),
        h('p.sala-pas', 'i escriu el codi'), h('p.sala-codi', { translate: 'no' }, codiBonic(soc.codi))),
      qr,
      h('div.sala-peu', null, estat, h('div.fila', null,
        boto('Copia l’enllaç', 'enllac', () => copia(enllac, 'Enllaç copiat. El pots enganxar a Classroom.'), 'suau'),
        boto('Tanca la sala', 'pany', async () => {
          const falten = gent.filter(a => !soc.respostes[a.id]).length;
          if (!(await confirma('Tanca la sala', `${M.esDesa() ? 'Les respostes que han arribat es queden desades.' : 'Aquest navegador no desa res: fes una còpia de les respostes abans de tancar la pàgina.'}${falten ? ` ${falten === 1 ? 'En falta una: qui no ha respost ho pot' : `En falten ${falten}: qui no ha respost ho pot`} fer un altre dia, si tornes a obrir la sala.` : ''}`, 'Tanca-la', 'primari'))) return;
          tancaSala();
          pintaQuadre();
          pintaSeguiment();
        }, 'suau'))));
  };

  /* ---------- per torns ---------- */
  const comencaTorns = async () => {
    const { camp, fila: filaPin } = campPin();
    const pin = await dialeg({
      titol: 'Tria un PIN per sortir-ne', classe: 'petita',
      cos: h('div', null, h('p', 'Així ningú no podrà veure els resultats mentre l’ordinador passa de mà en mà.'), filaPin, h('p.nota', 'Si te n’oblides, es desbloqueja sol al cap de 4 hores.')),
      botons: [{ text: 'Cancel·la', valor: null, classe: 'suau' }, { text: 'Comença', classe: 'primari', fes: () => { if (camp.value.length === 4) return camp.value; camp.focus(); avis('El PIN té quatre xifres'); return false; } }]
    });
    if (pin) torns(pin);
  };
  const perTorns = () => h('div.explica', null,
    h('ul.pautes', null,
      h('li', icona('torns', 26), h('span', 'Cadascú tria el seu nom, respon i passa l’ordinador a la persona següent.')),
      h('li', icona('pany', 26), h('span', 'Els resultats queden protegits amb un PIN que tries tu.')),
      h('li', icona('sensexarxa', 26), h('span', 'Funciona encara que caigui internet i serveix per a qui no s’ha pogut connectar.'))),
    boto('Comença', 'endavant', comencaTorns, 'primari gran'));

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
      if (c.length !== 1) return { t, error: c.length ? 'n’hi ha més d’un, escriu-ne el número' : 'no hi és' };
      return c[0].id === jo.id ? { t, error: 'és la mateixa persona' } : { a: c[0] };
    });
  };
  let actual = null;
  let marquesPaper = () => {};
  const enPaper = () => {
    actual = gent.find(a => a.id === (actual?.id || (aMig.soc === soc.id && aMig.id))) || perNumero.find(a => !soc.respostes[a.id]) || perNumero[0];
    /* La resposta que hi havia en obrir el full: si en desar-la n'hi ha una altra, es pregunta. */
    const previa = soc.respostes[actual.id];
    if (aMig.soc !== soc.id || aMig.id !== actual.id) aMig = { soc: soc.id, id: actual.id, textos: {} };
    const camps = soc.preguntes.map((q, i) => {
      const max = maxReal(q, gent.length);
      const surt = h('p.llegit', { id: `llegit-${q.id}`, translate: 'no', 'aria-live': 'polite' });
      const camp = h('input.camp', { id: `camp-${q.id}`, type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: max === 1 ? '4' : '4, 12, 7', 'aria-describedby': `llegit-${q.id}` });
      const mira = () => {
        const l = llegeix(camp.value, actual);
        const ids = [...new Set(l.filter(x => x.a).map(x => x.a.id))];
        const massa = ids.length > max;
        omple(surt, l.map(x => (x.a ? h('span', x.a.nom) : h('span.error', `${x.t}: ${x.error}`))), massa ? h('span.error', `màxim ${max}`) : null);
        return { ids, be: !massa && l.every(x => x.a) };
      };
      camp.addEventListener('input', () => { aMig.textos[q.id] = camp.value; mira(); });
      camp.value = aMig.textos[q.id] ?? (previa?.tries[q.id] || []).map(id => numDe.get(id)).join(', ');
      mira();
      return { q, camp, mira, fila: h('li', null, h('label', { for: `camp-${q.id}` }, h('span.num', i + 1), q.text), camp, surt) };
    });
    const guardaPaper = async () => {
      const l = camps.map(c => ({ id: c.q.id, ...c.mira() }));
      const mal = l.findIndex(x => !x.be);
      if (mal >= 0) { camps[mal].camp.focus(); avis(`Revisa la pregunta ${mal + 1}`, 'alerta'); return; }
      const ara = (M.obre(soc.id) || soc).respostes[actual.id];
      /* Cap resposta no en substitueix una de diferent sense preguntar-ho. */
      if (!ara || l.some(x => String(x.ids) !== String(ara.tries[x.id]))) {
        const nova = ara && ara.quan !== previa?.quan;
        if (ara && !(await confirma(`${actual.nom} ja ha respost`, nova ? 'Mentre hi escrivies, ha arribat la seva resposta des d’un altre ordinador. Vols canviar-la per la del paper?' : 'Vols canviar la resposta desada per la que acabes d’escriure?', 'Canvia-la'))) { if (nova) { aMig = {}; pintaQuadre(); } return; }
        const per = desaResposta(soc, actual.id, Object.fromEntries(l.map(x => [x.id, x.ids])), 'paper', { substitueix: true });
        sala?.anuncia();
        pintaSeguiment();
        if (per) { avis(M.SENSE_LLOC, 'alerta'); return; }
      }
      aMig = {};
      const i = perNumero.indexOf(actual);
      actual = [...perNumero.slice(i + 1), ...perNumero.slice(0, i)].find(a => !soc.respostes[a.id]) || actual;
      pintaQuadre();
      quadre.querySelector('.paper-camps input')?.focus();
    };
    camps.forEach((c, i) => c.camp.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (camps[i + 1]) camps[i + 1].camp.focus(); else guardaPaper();
    }));
    const tria = perNumero.map(a => h('option', { value: a.id, selected: a === actual }));
    marquesPaper = () => perNumero.forEach((a, i) => { tria[i].textContent = `${numDe.get(a.id)}. ${a.nom}${soc.respostes[a.id] ? ' ✓' : ''}`; });
    marquesPaper();
    return h('div.paper', null,
      h('div.paper-cap', null,
        h('label.qui', null, h('span', 'Respostes de'), h('select', { translate: 'no', onchange: e => { actual = gent.find(a => a.id === e.target.value); pintaQuadre(); } }, tria)),
        boto('Imprimeix el full', 'imprimeix', () => {
          /* Un cop imprès, els números ja no canvien encara que s'hi afegeixi algú. */
          if (soc.numeros?.length !== numDe.size) { soc.numeros = numeracio(soc); desa(true); }
          imprimeixFull(soc, perNumero.map(a => [numDe.get(a.id), a.nom]));
        }, 'suau')),
      h('ol.paper-camps', camps.map(c => c.fila)),
      h('div.fila.paper-peu', null, h('p.nota', 'Escriu els números del full, separats per comes. També hi pots posar el nom.'), boto('Desa i següent', 'endavant', guardaPaper, 'primari')));
  };

  const pintaQuadre = () => conserva(quadre, () => {
    omple(quadre,
      opcions('Com respondran', [
        { v: 'xarxa', text: 'Cadascú al seu ordinador', ico: 'ordinadors' },
        { v: 'torns', text: 'Per torns, en aquest', ico: 'torns' },
        { v: 'paper', text: 'En paper', ico: 'llista' }
      ], manera, v => { manera = v; pintaQuadre(); }, 'maneres'),
      manera === 'xarxa' ? enXarxa() : manera === 'torns' ? perTorns() : enPaper());
  });

  omple(arrel, h('div.recull', null, quadre, seguiment));
  pintaQuadre();
  pintaSeguiment();
  return escoltaSala(() => { pintaEstat(); pintaSeguiment(); });
}

/* ---------- full per imprimir ---------- */

/* gent: [[número, nom], …] */
function imprimeixFull(soc, gent) {
  const zona = document.getElementById('impressio');
  zona.className = 'full-paper';
  omple(zona,
    h('header', null, h('p', soc.titol || 'Sociograma'), h('p.nom-full', 'Nom: ', h('i'))),
    h('p.avis-full', 'Escriu el número de les persones que triïs. Si una pregunta no la vols contestar, deixa-la en blanc. Només ho veurà el teu professor o professora.'),
    h('ol.preguntes-full', soc.preguntes.map(q => {
      const lliure = q.max === SENSE_LIMIT;
      return h(lliure ? 'li.lliure' : 'li', null, h('p', q.text, lliure ? h('small', 'Pots triar tantes persones com vulguis.') : null),
        lliure ? h('i.linia') : h('div.caixes', Array.from({ length: maxReal(q, gent.length) }, () => h('i'))));
    })),
    h('ul.noms-full', { translate: 'no' }, gent.map(([n, nom]) => h('li', { 'data-n': n }, nom))));
  document.body.dataset.imprimeix = 'full';
  window.print();
}
