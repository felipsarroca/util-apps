/* SPDX-License-Identifier: AGPL-3.0-or-later */
import { h, omple, botoIcona, menu, avis } from './ui.js';
import { icona } from './icones.js';
import * as M from './magatzem.js';
import { inici, logo, peu, desaCopia, repeteix, esborraSociograma } from './inici.js';
import { prepara } from './prepara.js';
import { recull, salaOberta, reprenSala, tancaSala, escoltaSala, avisaCanvi, desaResposta } from './recull.js';
import { resultats } from './resultats.js';
import { entraSala, perTorns, netejaEsborranys } from './alumne.js';
import { codiBonic } from './config.js';
import { mida } from './mida.js';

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

/* ---------- capçalera del docent ---------- */
const PASSOS = [['prepara', 'Prepara'], ['recull', 'Recull'], ['resultats', 'Resultats']];

function capcalera(soc, pas, desa) {
  const titol = h('input.titol', {
    type: 'text', maxlength: 80, value: soc.titol, placeholder: 'Posa-hi un títol: 3r B, octubre', 'aria-label': 'Títol del sociograma', spellcheck: 'false',
    oninput: (e) => { soc.titol = e.target.value; document.title = `${soc.titol || 'Sociograma nou'} · Sociograma`; desa(); },
    onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); }
  });
  const passos = h('nav.passos', { 'aria-label': 'Passos' }, PASSOS.map(([clau, nom], i) => h('a', { href: `#/${clau}/${soc.id}`, 'aria-label': `${i + 1}. ${nom}`, 'aria-current': clau === pas ? 'step' : null }, h('i', i + 1), h('span', nom))));
  const senyal = h('a.senyal-sala', { href: `#/recull/${soc.id}`, hidden: true });
  const refresca = () => {
    const s = salaOberta(soc.id);
    senyal.hidden = !s || pas === 'recull';
    if (s) omple(senyal, h('i'), `Sala ${codiBonic(soc.codi)} oberta`);
  };
  refresca();
  const el = h('header.cap', null,
    h('a.marca', { href: '#', 'aria-label': 'Sociograma: inici' }, logo(30)), titol, passos,
    h('div.cap-dreta', null, senyal, menu(botoIcona('Més opcions', 'mesopcions', null, 'clar'), [
      { ico: 'torna', text: 'Torna’l a passar', peu: 'Mateixa classe, per veure què canvia', fes: async () => { const n = await repeteix(soc); if (n) va(`#/prepara/${n.id}`); } },
      { ico: 'desa', text: 'Desa’n una còpia', peu: 'Per obrir-la en un altre ordinador', fes: () => desaCopia(soc) },
      { separa: true },
      { ico: 'esborra', text: 'Esborra', classe: 'perill', fes: async () => { if (await esborraSociograma(soc)) { avis('Sociograma esborrat'); va('#'); } } }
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
    omple(arrel, cos);
    surt = entraSala(cos, codi, { canviaCodi: () => va('#') });
    return;
  }

  const [, pas, id] = r.split('/');
  const soc = id && (salaOberta(id)?.soc || M.obre(id));
  if (!soc || !PASSOS.some(([c]) => c === pas)) {
    if (id) avis('Aquest sociograma no és en aquest navegador', 'alerta');
    document.body.className = 'es-inici';
    document.title = 'Sociograma';
    surt = inici(arrel, va) || surt;
    return;
  }

  actual = soc;
  reprenSala(soc);
  document.body.className = `docent es-${pas}`;
  document.title = `${soc.titol || 'Sociograma nou'} · Sociograma`;
  const escriu = () => {
    descarta();
    const be = M.desa(soc);
    if (!be) avis(M.SENSE_LLOC, 'alerta');
    /* Si la sala és oberta, qui encara ha de triar el seu nom veu la llista al dia. */
    if (salaOberta(soc.id)) avisaCanvi();
    return be;
  };
  const desa = (ja) => {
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
    desa, va, escoltaSala, projectant: Boolean(salaOberta(soc.id)),
    repeteix: async () => { const n = await repeteix(soc); if (n) va(`#/prepara/${n.id}`); },
    torns: (pin) => {
      escriu();
      try { localStorage.setItem(PANY, JSON.stringify({ id: soc.id, pin, des: Date.now() })); } catch { /* es comprova tot seguit */ }
      /* Sense bloqueig desat, els resultats quedarien a l'abast de la classe: no es comença. */
      if (llegeixPany()?.pin !== pin) { avis('El navegador no deixa desar el PIN i els resultats no quedarien protegits. Fes servir un altre navegador.', 'alerta'); return; }
      ruta();
    }
  };
  const tanca = { prepara, recull, resultats }[pas](cos, soc, eines);
  surt = () => { enPlegar(); removeEventListener('pagehide', enPlegar); deixaSala(); tanca?.(); };
}

function obreTorns(pany) {
  const viu = () => salaOberta(pany.id)?.soc || M.obre(pany.id);
  const soc = viu();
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
      const per = s ? desaResposta(s, id, tries, 'aqui') : 'error';
      salaOberta(pany.id)?.anuncia();
      return per;
    },
    escolta: escoltaSala,
    surt: () => { localStorage.removeItem(PANY); va(`#/recull/${pany.id}`); }
  });
}

/* ---------- altres pestanyes ---------- */

const estructura = (s) => JSON.stringify([s.titol, s.alumnes, s.preguntes]);

/* El que desa una altra pestanya arriba al sociograma que es veu i al de la sala oberta, encara que sigui en segon pla. */
M.escolta((id, nou) => {
  const sala = salaOberta(id);
  const esVeu = actual?.id === id;
  const soc = sala?.soc || (esVeu ? actual : null);
  if (!soc) return;
  if (!nou) {
    if (sala) tancaSala();
    if (!esVeu) return;
    descarta();
    avis('Aquest sociograma s’ha esborrat en una altra pestanya', 'alerta');
    va('#');
    return;
  }
  /* Si aquí hi ha canvis per desar, només se'n prenen les respostes: la resta es desarà tot seguit. */
  const ambCanvis = esVeu && pendent;
  const diferent = !ambCanvis && estructura(nou) !== estructura(soc);
  for (const k of ambCanvis ? ['respostes'] : diferent ? Object.keys(nou) : ['respostes', 'equips', 'numeros', 'codi']) if (k !== 'codi' || !sala) soc[k] = nou[k];
  avisaCanvi();
  if (esVeu && diferent) ruta();
});

setInterval(netejaEsborranys, 60e3);
addEventListener('hashchange', ruta);
addEventListener('storage', e => { if (e.key === PANY) ruta(); });
addEventListener('beforeunload', e => { if (salaOberta()) e.preventDefault(); });
addEventListener('afterprint', () => { delete document.body.dataset.imprimeix; });
navigator.storage?.persist?.().catch(() => {});
ruta();
/* Còpia per continuar treballant sense internet. L'alumnat que entra amb un codi no la necessita. */
if ('serviceWorker' in navigator && !document.body.classList.contains('alumne')) navigator.serviceWorker.register('sw.js').catch(() => {});
