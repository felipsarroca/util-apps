/* SPDX-License-Identifier: AGPL-3.0-or-later */
import { h, omple, botoIcona, conserva, menu, avis, triaIdioma } from './ui.js';
import { icona } from './icones.js';
import * as M from './magatzem.js';
import { inici, logo, peu, desaCopia, repeteix, esborraSociograma } from './inici.js';
import { prepara } from './prepara.js';
import { recull, salaOberta, reprenSala, tancaSala, escoltaSala, avisaCanvi, desaResposta } from './recull.js';
import { resultats, mantePantalla } from './resultats.js';
import { entraSala, perTorns, netejaEsborranys } from './alumne.js';
import { codiBonic } from './config.js';
import { empremta } from './domini.js';
import { mida } from './mida.js';
import { desaIdioma, escoltaIdioma, idiomaInicial, idioma, perTraduir, posaIdioma, tr } from './idioma.js';
import { posaEnLlengua } from './plantilles.js';

const arrel = document.getElementById('app');
const va = (desti) => { if (location.hash === desti || (desti === '#' && !location.hash)) ruta(); else location.hash = desti; };

/* ---------- mida de la interfície ---------- */
function ajusta() {
  const m = mida({ w: innerWidth, alt: innerHeight, fora: outerWidth, densitat: devicePixelRatio, ratoli: matchMedia('(any-pointer: fine)').matches });
  const html = document.documentElement;
  html.style.setProperty('--ui-zoom', String(m.zoom));
  html.classList.toggle('estret', m.estret);
  html.classList.toggle('mobil', m.mobil);
}
ajusta();
addEventListener('resize', ajusta);

/* ---------- mode per torns: bloqueja tot el navegador fins al PIN ---------- */
const PANY = 'sociograma-pany';
const HORES = 4;
const llegeixPany = () => {
  try {
    const p = JSON.parse(localStorage.getItem(PANY));
    if (p && Date.now() - p.des < HORES * 3600e3 && M.obre(p.id)) return p;
    localStorage.removeItem(PANY);
  } catch { /* sense desament no hi ha bloqueig */ }
  return null;
};

/* ---------- idioma ---------- */
const senseIdioma = () => { avis(tr('No s’ha pogut carregar aquest idioma. Torna-ho a provar amb internet.'), 'alerta'); document.querySelectorAll('.idiomes select').forEach(s => { s.value = idioma(); }); };
/* A les pantalles del docent es torna a pintar tot; el que s'hi estava escrivint ja s'ha desat. */
async function canviaIdioma(codi) {
  if (!(await posaIdioma(codi))) { senseIdioma(); return; }
  desaIdioma(codi);
  /* També hi passen les preguntes de l'app, a la pantalla i a la sala oberta, mentre ningú no hagi respost. */
  for (const soc of new Set([actual, salaOberta()?.soc])) if (soc && M.posaAlDia(soc) && posaEnLlengua(soc)) M.desa(soc);
  mantePantalla();
  ruta();
  document.querySelector('.idiomes select')?.focus();
}

/* ---------- capçalera del docent ---------- */
const PASSOS = [['prepara', perTraduir('Prepara')], ['recull', perTraduir('Recull')], ['resultats', perTraduir('Resultats')]];
const titolFinestra = (soc) => { document.title = `${soc.titol || tr('Sociograma nou')} · Sociograma`; };

function capcalera(soc, pas, desa) {
  const titol = h('input.titol', {
    type: 'text', maxlength: 80, value: soc.titol, placeholder: tr('Posa-hi un títol: 3r B, octubre'), 'aria-label': tr('Títol del sociograma'), spellcheck: 'false',
    oninput: (e) => { soc.titol = e.target.value; titolFinestra(soc); desa(); },
    onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); }
  });
  const passos = h('nav.passos', { 'aria-label': tr('Passos') }, PASSOS.map(([clau, nom], i) => h('a', { href: `#/${clau}/${soc.id}`, 'aria-label': `${i + 1}. ${tr(nom)}`, 'aria-current': clau === pas ? 'step' : null }, h('i', i + 1), h('span', tr(nom)))));
  /* La sala pot ser d'un altre sociograma. La pantalla de recollir ja diu que la seva és oberta. */
  const senyal = h('a.senyal-sala');
  const refresca = () => {
    const s = salaOberta();
    senyal.hidden = !s || (pas === 'recull' && s.soc.id === soc.id);
    if (!s) return;
    senyal.href = `#/recull/${s.soc.id}`;
    omple(senyal, h('i'), tr('Sala {codi} oberta', { codi: codiBonic(s.codi) }));
  };
  refresca();
  const el = h('header.cap', null,
    h('a.marca', { href: '#', 'aria-label': tr('Torna a l’inici') }, logo(34)), titol, passos,
    h('div.cap-dreta', null, senyal, triaIdioma(canviaIdioma), menu(botoIcona(tr('Més opcions'), 'mesopcions', null, 'clar'), [
      { ico: 'torna', text: tr('Torna’l a passar'), peu: tr('Mateixa classe, per veure què canvia'), fes: async () => { const n = await repeteix(soc); if (n) va(`#/prepara/${n.id}`); } },
      { ico: 'desa', text: tr('Desa’n una còpia'), peu: tr('Per obrir-la en un altre ordinador'), fes: () => desaCopia(soc) },
      { separa: true },
      { ico: 'esborra', text: tr('Esborra'), classe: 'perill', fes: async () => { if (await esborraSociograma(soc)) { avis(tr('Sociograma esborrat')); va('#'); } } }
    ])));
  return { el, refresca };
}

/* ---------- rutes ---------- */
let surt = () => {};
/* El sociograma que es veu, i si té canvis d'aquesta pestanya que encara no s'han desat. */
let actual = null;
let pendent = false;
let espera;
const descarta = () => { pendent = false; clearTimeout(espera); };
/* Tal com l'ha deixat aquesta pantalla. Si després és diferent, ho ha canviat una altra pestanya i s'ha de tornar a pintar. */
let vist = '';
const estructura = (s) => JSON.stringify([s.copia, s.titol, s.alumnes, s.preguntes]);
const repinta = () => { if (actual && estructura(actual) !== vist) ruta(); };

/* S'ha esborrat en una altra pestanya, o s'han netejat les dades del navegador. */
function jaNoHiEs(id) {
  if (salaOberta(id)) tancaSala();
  if (actual?.id !== id) return;
  descarta();
  avis(tr('Aquest sociograma s’ha esborrat en una altra pestanya'), 'alerta');
  va('#');
}

function ruta() {
  surt();
  surt = () => {};
  actual = null;
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  document.body.className = '';
  let r = '';
  try { r = decodeURIComponent(location.hash.slice(1)); } catch { /* adreça mal escrita: s'obre l'inici */ }

  const pany = llegeixPany();
  if (pany) { obreTorns(pany); return; }

  const codi = r.replace(/\s/g, '');
  if (/^\d{6}$/.test(codi)) {
    document.body.className = 'alumne';
    document.title = 'Sociograma';
    const cos = h('main.alumne-cos');
    const dalt = h('div.alumne-dalt');
    const pintaDalt = () => conserva(dalt, () => omple(dalt, triaIdioma(async (x) => {
      desaIdioma(x, true);
      if (!(await posaIdioma(x))) { desaIdioma(idioma(), true); senseIdioma(); }
    })));
    pintaDalt();
    omple(arrel, dalt, cos);
    const plega = entraSala(cos, codi, { canviaCodi: () => va('#') });
    const deixa = escoltaIdioma(pintaDalt);
    surt = () => { deixa(); plega(); };
    return;
  }

  const [, pas, id] = r.split('/');
  const soc = id && (salaOberta(id)?.soc || M.obre(id));
  if (!soc || !PASSOS.some(([c]) => c === pas)) {
    if (id) avis(tr('Aquest sociograma no és en aquest navegador'), 'alerta');
    document.body.className = 'es-inici';
    document.title = 'Sociograma';
    surt = inici(arrel, va, triaIdioma(canviaIdioma)) || surt;
    return;
  }

  actual = soc;
  vist = estructura(soc);
  reprenSala(soc);
  document.body.className = `docent es-${pas}`;
  titolFinestra(soc);
  const escriu = () => {
    descarta();
    const be = M.desa(soc);
    if (!be && M.esPle()) avis(M.senseLloc(), 'alerta');
    else if (!be) { setTimeout(jaNoHiEs, 0, soc.id); return false; }
    /* Si la sala és oberta, qui encara ha de triar el seu nom veu la llista al dia. */
    if (salaOberta(soc.id)) avisaCanvi();
    /* En desar-ho s'hi afegeix el que ha canviat una altra pestanya: s'ha de veure, però no a mig fer una altra cosa. */
    setTimeout(repinta);
    return be;
  };
  const desa = (ja) => {
    vist = estructura(soc);
    if (ja) return escriu();
    pendent = true;
    clearTimeout(espera);
    espera = setTimeout(escriu, 350);
    return true;
  };
  const enPlegar = () => { if (pendent) escriu(); };
  addEventListener('pagehide', enPlegar);

  const cap = capcalera(soc, pas, desa);
  const cos = h(`main.cos.cos-${pas}`);
  omple(arrel, cap.el, cos, pas === 'prepara' ? peu() : null);
  const deixaSala = escoltaSala(cap.refresca);
  const eines = {
    desa, va, escoltaSala,
    /* Mentre hi hagi una sala oberta, la classe pot estar veient aquesta pestanya: tant és de quin sociograma sigui. */
    projectant: salaOberta()?.soc.id ?? null,
    repeteix: async () => { const n = await repeteix(soc); if (n) va(`#/prepara/${n.id}`); },
    torns: (pin) => {
      escriu();
      try { localStorage.setItem(PANY, JSON.stringify({ id: soc.id, pin, des: Date.now() })); } catch { /* es comprova tot seguit */ }
      /* Sense bloqueig desat, els resultats quedarien a l'abast de la classe: no es comença. */
      if (llegeixPany()?.pin !== pin) { avis(tr('El navegador no deixa desar el PIN i els resultats no quedarien protegits. Fes servir un altre navegador.'), 'alerta'); return; }
      ruta();
    }
  };
  const tanca = { prepara, recull, resultats }[pas](cos, soc, eines);
  surt = () => { enPlegar(); removeEventListener('pagehide', enPlegar); deixaSala(); tanca?.(); };
}

function obreTorns(pany) {
  const viu = () => salaOberta(pany.id)?.soc || M.obre(pany.id);
  const soc = viu();
  const versio = empremta(soc);
  reprenSala(soc);
  document.body.className = 'alumne torns';
  document.title = 'Sociograma';
  const cos = h('main.alumne-cos');
  omple(arrel, cos);
  surt = perTorns(cos, {
    alumnes: soc.alumnes,
    preguntes: soc.preguntes,
    pin: pany.pin,
    estat: (id) => (viu()?.respostes[id] ? 'fet' : salaOberta(pany.id)?.responent(id) ? 'ocupat' : 'lliure'),
    desa: (id, tries) => {
      const s = viu();
      const per = s ? desaResposta(s, id, tries, 'aqui', { versio }) : 'error';
      salaOberta(pany.id)?.anuncia();
      return per;
    },
    escolta: escoltaSala,
    /* Cadascú la pot canviar mentre respon: no es recorda, i en acabar torna la del docent. */
    idiomes: () => triaIdioma(async (x) => { if (!(await posaIdioma(x))) senseIdioma(); }),
    surt: async () => { localStorage.removeItem(PANY); await posaIdioma(idiomaInicial()); va(`#/recull/${pany.id}`); }
  });
}

/* ---------- altres pestanyes ---------- */

/* El que desa una altra pestanya arriba al sociograma que es veu i al de la sala oberta, encara que sigui en segon pla. */
M.escolta((id, hiEs) => {
  if (!hiEs) { jaNoHiEs(id); return; }
  const esVeu = actual?.id === id;
  const sala = salaOberta(id);
  const soc = sala?.soc || (esVeu ? actual : null);
  if (soc) M.posaAlDia(soc);
  if (M.esPle()) avis(M.senseLloc(), 'alerta');
  /* S'hi ha obert una còpia al damunt: els que són a la sala no n'han de rebre els noms sense que el docent la torni a obrir. */
  if (sala && sala.copia !== soc.copia) tancaSala();
  /* També per torns, on no hi ha cap sociograma obert: així no es torna a oferir el nom de qui ja ha respost. */
  avisaCanvi();
  if (esVeu) repinta();
});

setInterval(netejaEsborranys, 60e3);
addEventListener('hashchange', ruta);
addEventListener('storage', e => { if (e.key === PANY) ruta(); });
addEventListener('beforeunload', e => { if (salaOberta()) e.preventDefault(); });
addEventListener('afterprint', () => { delete document.body.dataset.imprimeix; });
navigator.storage?.persist?.().catch(() => {});
await posaIdioma(idiomaInicial());
ruta();
/* Còpia per continuar treballant sense internet. L'alumnat que entra amb un codi no la necessita. */
if ('serviceWorker' in navigator && !document.body.classList.contains('alumne')) navigator.serviceWorker.register('sw.js').catch(() => {});
