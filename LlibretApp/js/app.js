// SPDX-License-Identifier: AGPL-3.0-or-later
// Arrencada, navegació i pintat de les vistes.
import { ara, carrega, connecta, connectat, DEMO, engega, ErrorServidor, estat, observa, pendents, sincronitza, xarxa } from './magatzem.js';
import { VERSIO } from './config.js';
import { classeActual } from './domini.js';
import { avisa, el, escolta, html, icona, obreFull } from './ui.js';
import * as avui from './vistes/avui.js';
import * as aula from './vistes/aula.js';
import * as orals from './vistes/orals.js';
import * as seguiment from './vistes/seguiment.js';
import * as configuracio from './vistes/configuracio.js';
import * as entrada from './vistes/entrada.js';
import * as adapta from './vistes/adapta.js';

const VISTES = { avui, aula, orals, oral: orals, seguiment, configuracio, entrada, adapta };
const MENU = [['avui', 'calendar-days', 'Avui'], ['orals', 'presentation', 'Orals'], ['seguiment', 'users', 'Seguiment'], ['configuracio', 'settings', 'Ajustos']];
const app = el('#app'); const nav = el('#nav');
let nomVista = ''; let vista = avui;

export const ves = (ruta, { substitueix = false } = {}) => {
  if (substitueix) { history.replaceState(null, '', `#/${ruta}`); canvia(); } else location.hash = `/${ruta}`;
};

/** Estat de la sincronització, visible a totes les vistes. */
export function indicador() {
  const n = pendents();
  const [ic, text, classe] = DEMO ? ['sparkles', 'Demostració', 'demo']
    : xarxa.fase === 'treballant' ? ['refresh-cw', 'Desant…', 'gira']
      : xarxa.fase === 'error' ? ['triangle-alert', 'Error en desar', 'malament']
        : xarxa.fase === 'fora' ? ['cloud-off', n ? `Sense connexió · ${n} per enviar` : 'Sense connexió', 'fora']
          : n ? ['cloud-upload', `${n} per enviar`, 'fora'] : ['check', 'Desat', 'be'];
  return html`<button class="indicador ${classe}" data-f="_sincronitza" title="${xarxa.error || text}" aria-label="${text}">${icona(ic)}<span>${text}</span></button>`;
}

const pintaNav = () => {
  nav.innerHTML = html`<a class="marca" href="#/avui" aria-label="LlibretApp"><img src="favicon.svg" alt=""></a>
    ${MENU.map(([id, ic, nom]) => html`<a href="#/${id}" class="${id === nomVista || (id === 'orals' && nomVista === 'oral') ? 'actiu' : ''}" ${id === nomVista ? html`aria-current="page"` : ''}>${icona(ic)}<span>${nom}</span></a>`)}
    ${indicador()}`;
};

export function pinta() {
  const posicions = Object.fromEntries([...app.querySelectorAll('[data-rodola]')].map((x) => [x.dataset.rodola, x.scrollTop]));
  app.innerHTML = vista.pinta();
  app.querySelectorAll('[data-rodola]').forEach((x) => { x.scrollTop = posicions[x.dataset.rodola] || 0; });
  vista.despres?.(app);
}

function canvia() {
  // Torna de la pàgina d'entrada amb un codi d'un sol ús: #codi=XXXX-XXXX
  const codi = location.hash.match(/^#codi=([\w-]+)/)?.[1];
  if (codi) { history.replaceState(null, '', `${location.pathname}${location.search}#/entrada`); entra(codi); }
  let [nom, ...parts] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  if (!connectat()) { if (nom !== 'adapta') nom = 'entrada'; } else if (!VISTES[nom] || nom === 'entrada') nom = 'avui';
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  const mateixa = nom === nomVista;
  nomVista = nom; vista = VISTES[nom];
  document.body.dataset.vista = nom; document.body.classList.toggle('sense-menu', !connectat());
  if (vista.obre?.(parts, nom) === false) return;
  pintaNav(); pinta();
  if (!mateixa) { scrollTo(0, 0); app.scrollTop = 0; app.focus({ preventScroll: true }); }
}

export async function entra(codi) {
  avisa('Connectant…', { temps: 15000 });
  try {
    await connecta(codi);
    avisa('Dispositiu connectat');
    ves(estat.materies.length ? 'avui' : 'configuracio/alumnat', { substitueix: true });
  } catch (e) { avisa(e instanceof ErrorServidor ? e.message : 'No puc arribar al servidor. Comprova la connexió i torna-ho a provar.', { error: true, temps: 6000 }); }
}

function explicaDemo() {
  const f = obreFull({
    titol: 'Això és una demo', classe: 'petit',
    cos: () => html`<p class="full-text">L’alumnat és inventat i res no es desa: toca-ho tot sense por. En tornar a carregar la pàgina, comença de nou.</p>
      <div class="fila-botons fila-demo"><a class="boto suau" href="${location.pathname}">${icona('log-out')} Surt de la demo</a><button class="boto ple" data-f="teva">${icona('copy')} Fes-te la teva</button></div>`,
    accions: { teva: () => { f.tanca(); ves('adapta'); } },
  });
}

const accionsComunes = {
  _sincronitza: async () => {
    if (DEMO) { explicaDemo(); return; }
    if (await sincronitza({ llegeix: true })) avisa('Tot està desat al Google Sheets');
    else avisa(xarxa.error || 'Ara no hi ha connexió. S’enviarà tot sol quan torni.', { error: xarxa.fase === 'error' });
  },
};

observa((que) => {
  if (que === 'desconnectat') { avisa('Aquest dispositiu ja no està connectat.', { error: true }); canvia(); return; }
  if (que === 'xarxa' || que === 'local') {
    pintaNav(); document.querySelectorAll('#app .indicador').forEach((x) => { x.outerHTML = indicador(); });
    return;
  }
  vista.arriba?.();
  // El que arriba del servidor no ha d'interrompre qui escriu o té un full obert.
  if (que === 'remot' && !document.querySelector('dialog[open]') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) pinta();
});

escolta(app, () => ({ ...accionsComunes, ...vista.accions }));
escolta(nav, () => accionsComunes);
addEventListener('hashchange', canvia);
addEventListener('resize', () => vista.despres?.(app));
// L'app sovint es queda oberta d'una classe a l'altra: en tornar-hi, i cada mig minut, mira si ja en toca una altra.
const miraHora = () => { if (document.visibilityState === 'visible') vista.rellotge?.(); };
document.addEventListener('visibilitychange', miraHora); setInterval(miraHora, 30000);

el('#versio').textContent = ` · Versió: ${VERSIO}`;
await carrega();
if (connectat() && /^#?\/?$/.test(location.hash)) {
  // Si ara mateix hi ha classe, s'obre directament.
  const c = classeActual(estat, ara());
  if (c?.materia) { history.replaceState(null, '', '#/avui'); history.pushState(null, '', `#/aula/${c.data}/${c.inici}/${c.materia.id}`); }
}
canvia();
if (!DEMO) engega();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
