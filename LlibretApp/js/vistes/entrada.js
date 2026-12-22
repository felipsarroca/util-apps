// SPDX-License-Identifier: AGPL-3.0-or-later
import { URL_ENTRADA } from '../config.js';
import { entra } from '../app.js';
import { el, html, icona } from '../ui.js';

export const pinta = () => html`<section class="entrada">
  <div class="entrada-carta">
    <header class="entrada-cap"><img src="favicon.svg" alt=""><div><h1>LlibretApp</h1><p>Què passa a cada classe, apuntat amb un toc.</p></div></header>
    <div class="entrada-registre">
      ${URL_ENTRADA ? html`<a class="boto ple gran" href="${URL_ENTRADA}" target="_blank" rel="noopener">${icona('lock-keyhole')} Entra amb el compte de l’escola</a>`
    : html`<p class="nota-info">El servidor encara no està configurat.</p>`}
      <form class="entrada-codi">
        <input id="codi" aria-label="Codi per connectar el dispositiu" inputmode="text" autocomplete="one-time-code" autocapitalize="characters" maxlength="12" placeholder="Tens un codi?">
        <button class="boto suau">Connecta</button>
      </form>
    </div>
    <section class="entrada-teva" aria-labelledby="us">
      <h2 id="us">Una app, una sola persona</h2>
      <div class="lligam">
        <div><span class="lligam-ic">${icona('smartphone')}${icona('laptop')}</span><b>La teva app</b><small>mòbil i ordinador</small></div>
        <i class="lligam-fil" aria-hidden="true">${icona('link')}</i>
        <div><span class="lligam-ic full-ic">${icona('file-spreadsheet')}<i>${icona('lock-keyhole')}</i></span><b>El teu full</b><small>Google Sheets privat</small></div>
      </div>
      <p>Tot el que apuntes es desa en aquest full. No el comparteixis: hi ha dades de l’alumnat.</p>
    </section>
  </div>
  <nav class="entrada-altres" aria-label="Si encara no la tens">
    <a href="?demo">${icona('sparkles')}<span><b>Prova la demo</b><small>Amb alumnat inventat</small></span></a>
    <a href="#/adapta">${icona('copy')}<span><b>Fes-te la teva</b><small>Una còpia per a tu</small></span></a>
  </nav>
</section>`;

/** El botó i la tecla Retorn fan el mateix. */
export function despres() {
  el('.entrada-codi').addEventListener('submit', (e) => { e.preventDefault(); const v = el('#codi').value.trim(); if (v) entra(v); });
}
