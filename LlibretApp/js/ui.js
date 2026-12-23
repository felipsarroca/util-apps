// SPDX-License-Identifier: AGPL-3.0-or-later
// Peces d'interfície: plantilles amb escapament automàtic, icones, fulls emergents i avisos.
import { TRACOS } from './icones.js';

class Html { constructor(t) { this.t = t; } toString() { return this.t; } }
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const peca = (v) => (v instanceof Html ? v.t : Array.isArray(v) ? v.map(peca).join('')
  : v === null || v === undefined || v === false || v === true ? '' : String(v).replace(/[&<>"']/g, (c) => ESC[c]));

/** Plantilla que escapa qualsevol valor que no sigui ja Html. */
export const html = (t, ...v) => new Html(t.reduce((s, p, i) => s + p + (i < v.length ? peca(v[i]) : ''), ''));

export const icona = (nom, classe = '') => new Html(`<svg class="ic ${classe}" viewBox="0 0 24 24" aria-hidden="true">${TRACOS[nom] || ''}</svg>`);

export const el = (sel, arrel = document) => arrel.querySelector(sel);

/** Delegació de clics, canvis i escriptura: data-f="nom" crida accions.nom(dades, element, esdeveniment). */
export function escolta(arrel, accions) {
  const crida = (e, atribut) => {
    const t = e.target.closest?.(`[${atribut}]`);
    if (!t || !arrel.contains(t)) return;
    const f = accions()[t.getAttribute(atribut)];
    if (f) f(t.dataset, t, e);
  };
  arrel.addEventListener('click', (e) => crida(e, 'data-f'));
  arrel.addEventListener('change', (e) => crida(e, 'data-canvi'));
  arrel.addEventListener('input', (e) => crida(e, 'data-escriu'));
}

/** Full emergent: des de baix al mòbil, centrat a l'ordinador. `cos` es torna a pintar amb full.pinta(). */
export function obreFull({ titol, sub = '', cos, accions = {}, classe = '', enTancar }) {
  const d = document.createElement('dialog');
  d.className = `full ${classe}`;
  document.body.append(d);
  const full = {
    d,
    pinta() {
      const dalt = el('.full-cos', d)?.scrollTop || 0;
      d.innerHTML = html`<header class="full-cap"><div><h2>${typeof titol === 'function' ? titol() : titol}</h2>${sub && html`<p>${sub}</p>`}</div>
        <button class="rodo" data-f="_tanca" aria-label="Tanca">${icona('x')}</button></header><div class="full-cos">${cos()}</div>`;
      el('.full-cos', d).scrollTop = dalt;
    },
    tanca() { if (d.open) d.close(); },
  };
  d.addEventListener('close', () => { d.remove(); enTancar?.(); });
  d.addEventListener('click', (e) => { if (e.target === d) full.tanca(); });
  escolta(d, () => ({ ...accions, _tanca: () => full.tanca() }));
  full.pinta();
  d.showModal();
  // Sense això, el primer camp de text obriria el teclat del mòbil.
  if (!d.querySelector('[autofocus]')) el('.full-cap .rodo', d).focus({ preventScroll: true });
  return full;
}

export function confirma({ titol, text, boto, perill = false }) {
  return new Promise((resol) => {
    let resposta = false;
    const f = obreFull({
      titol, classe: 'petit',
      cos: () => html`<p class="full-text">${text}</p><div class="fila-botons"><button class="boto suau" data-f="_tanca">Cancel·la</button>
        <button class="boto ${perill ? 'perill' : 'ple'}" data-f="si">${boto}</button></div>`,
      accions: { si: () => { resposta = true; f.tanca(); } },
      enTancar: () => resol(resposta),
    });
  });
}

let rellotge;
export function avisa(text, { accio, enAccio, error = false, temps = 3200 } = {}) {
  const c = el('#avis');
  c.innerHTML = html`<span>${text}</span>${accio && html`<button data-f="accio">${accio}</button>`}`;
  c.className = `visible${error ? ' error' : ''}`;
  c.onclick = (e) => { if (e.target.closest('button')) { c.className = ''; enAccio?.(); } };
  clearTimeout(rellotge);
  rellotge = setTimeout(() => { c.className = ''; }, accio ? temps + 2500 : temps);
}

export const amagaAvis = () => { el('#avis').className = ''; };

/** Amb el missatge buit no surt cap avís. Diu si s'ha pogut copiar. */
export async function copia(text, missatge = 'Copiat', opcions = {}) {
  try { await navigator.clipboard.writeText(text); if (missatge) avisa(missatge, opcions); return true; } catch { avisa('No s’ha pogut copiar. Selecciona el text i copia’l a mà.', { error: true }); return false; }
}

export function baixa(nom, contingut, tipus) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contingut], { type: tipus }));
  a.download = nom; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
