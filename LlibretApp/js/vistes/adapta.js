// SPDX-License-Identifier: AGPL-3.0-or-later
// «Fes-te la teva»: què cal, la plantilla de dades i les instruccions per a la IA (ADAPTA.md).
import { connectat, DEMO } from '../magatzem.js';
import { pinta as repinta } from '../app.js';
import { avisa, copia, el, html, icona } from '../ui.js';

let pas = 1; let original = ''; let text = '';
const PASSOS = [[1, 'Què cal'], [2, 'Plantilla'], [3, 'Instruccions']];

export function obre() {
  if (!original) fetch('ADAPTA.md').then((r) => (r.ok ? r.text() : Promise.reject())).then((t) => { original = t.trim(); text = text || original; if (el('#instruccions')) el('#instruccions').value = text; })
    .catch(() => avisa('No he pogut carregar les instruccions. Comprova la connexió i torna-hi.', { error: true }));
  return true;
}

const punt = (ic, titol, cos) => html`<li>${icona(ic)}<div><b>${titol}</b><p>${cos}</p></div></li>`;

const cossos = {
  1: () => html`<h2><i>1</i>Què necessites</h2>
    <ul class="punts">
      ${punt('sparkles', 'Una IA que treballi a l’ordinador', 'Com Claude Code o Codex. Ha de poder obrir fitxers i executar ordres: amb un xat no n’hi ha prou.')}
      ${punt('file-spreadsheet', 'Un compte de Google', 'Hi viuran les dades, en un full privat que només has d’obrir tu. Millor el compte del centre, si et deixa fer servir Apps Script.')}
      ${punt('cloud-upload', 'Un compte de GitHub', 'És gratuït. Hi haurà l’app, però cap dada.')}
      ${punt('users', 'Les teves llistes', 'Alumnat, matèries, horari i dates d’avaluació. Les posaràs a la plantilla.')}
    </ul>
    <p class="nota-info">${icona('triangle-alert')}<span>Abans de posar-hi noms, comprova que el centre t’ho permet.</span></p>`,
  2: () => html`<h2><i>2</i>Omple la plantilla</h2>
    <a class="boto ple" href="assets/plantilla-llibretapp.xlsx" download>${icona('download')} Baixa la plantilla (Excel)</a>
    <ul class="punts">
      ${punt('calendar-days', 'Dades', 'Curs i dates d’avaluació. Són al calendari del centre.')}
      ${punt('notebook-pen', 'Matèries', 'Un codi curt, el nom i els grups que la fan.')}
      ${punt('users', 'Alumnat', 'Cognoms i nom separats, i el grup. Ho trobaràs a la llista de classe o al programa de gestió.')}
      ${punt('clock', 'Horari', 'El codi de la matèria a cada hora. No cal si el tens al Google Calendar.')}
    </ul>
    <p class="nota-info">${icona('lock-keyhole')}<span>No la donis a la IA: hi ha noms. La importaràs tu a l’app. <a href="?demo#/configuracio/alumnat">Prova-la a la demo</a>: no surt de l’ordinador.</span></p>`,
  3: () => html`<h2><i>3</i>Dona això a la IA</h2>
    <p>Canvia el que hi ha entre claudàtors: idioma, graella, escala de notes… La resta no cal tocar-la.</p>
    <textarea id="instruccions" data-escriu="escriu" aria-label="Instruccions per a la IA" spellcheck="false">${text}</textarea>
    <div class="fila-botons"><button class="boto fantasma" data-f="torna">Torna a l’original</button><button class="boto ple" data-f="copia">${icona('copy')} Copia-ho tot</button></div>`,
};

export const pinta = () => html`<div class="pagina adapta" data-pas="${pas}">
  <header class="cap-pagina">${DEMO || connectat() ? '' : html`<a class="rodo" href="#/entrada" aria-label="Torna a l’inici">${icona('chevron-left')}</a>`}<div><h1>Fes-te la teva</h1><p class="nomes-gran">Una còpia de la LlibretApp amb el teu alumnat, el teu idioma i la teva graella. La munta una IA; tu només hi poses les dades.</p></div></header>
  <div class="segments ample nomes-petit">${PASSOS.map(([n, nom]) => html`<button class="${n === pas ? 'neutre' : ''}" data-f="pas" data-n="${n}">${n}. ${nom}</button>`)}</div>
  <div class="passos">${PASSOS.map(([n]) => html`<section class="carta pas-${n}">${cossos[n]()}</section>`)}</div></div>`;

export const accions = {
  pas: ({ n }) => { pas = Number(n); repinta(); },
  escriu: (_, t) => { text = t.value; },
  torna: () => { text = original; el('#instruccions').value = text; },
  copia: () => copia(text, 'Copiat. Enganxa-ho a la IA.'),
};
