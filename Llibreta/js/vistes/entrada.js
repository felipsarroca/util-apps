// SPDX-License-Identifier: AGPL-3.0-or-later
import { URL_ENTRADA } from '../config.js';
import { entra } from '../app.js';
import { el, html, icona } from '../ui.js';

export const pinta = () => html`<section class="entrada">
  <div class="entrada-carta">
    <img src="favicon.svg" alt="" class="entrada-logo">
    <h1>LlibretApp</h1>
    <p>Què passa a cada classe, apuntat amb un toc i a punt per als butlletins.</p>
    <a class="boto ple gran" href="?demo">${icona('sparkles')} Prova la demo</a>
    <a class="boto suau gran" href="#/adapta">${icona('copy')} Fes-te la teva</a>
    <div class="entrada-propia">
      <h2>Ja la tens?</h2>
      ${URL_ENTRADA ? html`<a class="boto fantasma vora" href="${URL_ENTRADA}" target="_blank" rel="noopener">${icona('lock-keyhole')} Entra amb el compte de l’escola</a>`
    : html`<p class="nota-info">El servidor encara no està configurat.</p>`}
      <form class="entrada-codi">
        <input id="codi" aria-label="Codi per connectar el dispositiu" inputmode="text" autocomplete="one-time-code" autocapitalize="characters" maxlength="12" placeholder="Codi: ABCD-2345">
        <button class="boto suau">Connecta</button>
      </form>
    </div>
  </div>
</section>`;

/** El botó i la tecla Retorn fan el mateix. */
export function despres() {
  el('.entrada-codi').addEventListener('submit', (e) => { e.preventDefault(); const v = el('#codi').value.trim(); if (v) entra(v); });
}
