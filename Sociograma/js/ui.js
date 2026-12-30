/* SPDX-License-Identifier: AGPL-3.0-or-later */
import { icona } from './icones.js';
import { IDIOMES, idioma, tr } from './idioma.js';

/* Crea elements: h('button.primari', { onclick }, 'Text'). El text sempre s'escapa. */
export function h(sel, attrs, ...fills) {
  const [cap, ...classes] = sel.split('.');
  const el = document.createElement(cap || 'div');
  if (classes.length) el.className = classes.join(' ');
  let a = attrs;
  if (a === null || a === undefined || a instanceof Node || typeof a !== 'object' || Array.isArray(a)) {
    if (a !== undefined && a !== null) fills.unshift(a);
    a = {};
  }
  for (const [k, v] of Object.entries(a)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = `${el.className} ${v}`.trim();
    else if (k === 'style') el.style.cssText = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'hidden' || k === 'selected') el[k] = Boolean(v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  posa(el, fills);
  return el;
}

function posa(el, fills) {
  for (const f of fills.flat(Infinity)) {
    if (f === null || f === undefined || f === false) continue;
    el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
}

export const omple = (el, ...fills) => { el.replaceChildren(); posa(el, fills); return el; };

/* Torna a pintar una zona sense que qui va amb el teclat perdi on era. Si el botó s'ha apagat, passa al del costat. */
export function conserva(zona, fes) {
  const clau = (el) => el.dataset.f || (el.dataset.v && `${el.parentElement.getAttribute('aria-label')}|${el.dataset.v}`) || (el.dataset.i && `i${el.dataset.i}`);
  const abans = zona.contains(document.activeElement) ? clau(document.activeElement) : null;
  fes();
  if (!abans) return;
  const el = [...zona.querySelectorAll('[data-f], [data-v], [data-i][tabindex]')].find(x => clau(x) === abans);
  (el?.disabled ? el.parentElement.querySelector('button:enabled') : el)?.focus({ preventScroll: true });
}

/* Les icones que indiquen avançar van després del text. */
const DESPRES = new Set(['endavant', 'envia']);

export const boto = (text, ico, fes, classe = '', extra = {}) =>
  h(`button.boto${classe ? `.${classe.split(' ').join('.')}` : ''}`, { type: 'button', onclick: fes, ...extra }, ico && !DESPRES.has(ico) && icona(ico, 18), text && h('span', text), DESPRES.has(ico) && icona(ico, 18));

export const botoIcona = (titol, ico, fes, classe = '', extra = {}) =>
  h(`button.rodo${classe ? `.${classe.split(' ').join('.')}` : ''}`, { type: 'button', title: titol, 'aria-label': titol, onclick: fes, ...extra }, icona(ico, 18));

/* Selector d'una opció entre poques. */
export function opcions(etiqueta, llista, valor, canvia, classe = '') {
  const grup = h(`div.opcions${classe ? `.${classe}` : ''}`, { role: 'radiogroup', 'aria-label': etiqueta });
  const tria = (v) => {
    [...grup.children].forEach(b => {
      const si = b.dataset.v === v;
      b.setAttribute('aria-checked', si);
      b.tabIndex = si ? 0 : -1;
    });
  };
  llista.forEach(o => grup.append(h('button', {
    type: 'button', role: 'radio', 'data-v': o.v, title: o.titol, class: o.classe,
    onclick: () => { tria(o.v); canvia(o.v); }
  }, o.ico && icona(o.ico, 17), o.text && h('span', o.text))));
  grup.addEventListener('keydown', e => {
    const pas = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!pas) return;
    e.preventDefault();
    const b = [...grup.children];
    const seg = b[(b.indexOf(document.activeElement) + pas + b.length) % b.length];
    seg.focus();
    seg.click();
  });
  tria(valor);
  /* Si no n'hi ha cap de triada, també s'hi ha de poder arribar amb el teclat. */
  if (![...grup.children].some(b => b.tabIndex === 0) && grup.firstChild) grup.firstChild.tabIndex = 0;
  return grup;
}

/* Menú petit ancorat a un botó. */
export function menu(botoEl, elements) {
  const caixa = h('div.menu', { role: 'menu', hidden: true });
  const tanca = () => { caixa.hidden = true; botoEl.setAttribute('aria-expanded', 'false'); };
  elements.filter(Boolean).forEach(x => caixa.append(x.separa ? h('hr') : h('button', {
    type: 'button', role: 'menuitem', class: x.classe, onclick: () => { tanca(); x.fes(); }
  }, icona(x.ico, 18), h('span', x.text, x.peu && h('small', x.peu)))));
  botoEl.setAttribute('aria-haspopup', 'menu');
  botoEl.setAttribute('aria-expanded', 'false');
  const ancora = h('div.ancora', null, botoEl, caixa);
  botoEl.addEventListener('click', () => {
    caixa.hidden = !caixa.hidden;
    botoEl.setAttribute('aria-expanded', String(!caixa.hidden));
    if (!caixa.hidden) caixa.querySelector('button')?.focus();
  });
  ancora.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !caixa.hidden) { e.stopPropagation(); tanca(); botoEl.focus(); }
    const pas = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (pas && !caixa.hidden) {
      e.preventDefault();
      const b = [...caixa.querySelectorAll('button')];
      b[(b.indexOf(document.activeElement) + pas + b.length) % b.length].focus();
    }
  });
  ancora.addEventListener('focusout', e => { if (!ancora.contains(e.relatedTarget)) tanca(); });
  return ancora;
}

/* A la portada, a la capçalera del docent i a la pantalla de l'alumnat. Cada llengua es diu pel seu nom. */
export function triaIdioma(canvia) {
  const llista = h('select', { 'aria-label': tr('Idioma'), 'data-f': 'idioma', onchange: () => canvia(llista.value) },
    Object.entries(IDIOMES).map(([codi, nom]) => h('option', { value: codi, lang: codi, selected: codi === idioma() }, nom)));
  return h('label.idiomes', { title: tr('Idioma'), translate: 'no' }, icona('globus', 17), llista);
}

/* Finestra emergent. Es resol amb el valor del botó triat o amb null si es tanca. */
export function dialeg({ titol, cos, botons = [], classe = '' }) {
  return new Promise(resol => {
    let valor = null;
    const d = h(`dialog.finestra${classe ? `.${classe.split(' ').join('.')}` : ''}`, { 'aria-label': titol },
      h('div.finestra-cap', null, h('h2', titol), botoIcona(tr('Tanca'), 'tanca', () => d.close(), 'clar')),
      h('div.finestra-cos', null, cos),
      botons.length ? h('div.finestra-peu', null, botons.map(b => boto(b.text, b.ico, () => {
        const r = b.fes ? b.fes() : b.valor;
        if (b.fes && r === false) return;
        valor = r;
        d.close();
      }, b.classe || ''))) : null);
    d.addEventListener('close', () => { d.remove(); resol(valor); });
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || !e.target.matches('.finestra-cos input')) return;
      e.preventDefault();
      d.querySelector('.finestra-peu .primari')?.click();
    });
    document.body.append(d);
    d.showModal();
  });
}

/* PIN de quatre xifres. No es veu mentre s'escriu: la pantalla es pot estar projectant. */
export function campPin() {
  const camp = h('input.pin.amagat', { type: 'text', inputmode: 'numeric', maxlength: 4, autocomplete: 'off', placeholder: '0000', 'aria-label': tr('PIN de quatre xifres'), autofocus: true });
  camp.addEventListener('input', () => { camp.value = camp.value.replace(/\D/g, ''); });
  const ull = botoIcona(tr('Mostra el PIN'), 'veu', () => {
    const amagat = camp.classList.toggle('amagat');
    ull.title = amagat ? tr('Mostra el PIN') : tr('Amaga el PIN');
    ull.setAttribute('aria-label', ull.title);
    omple(ull, icona(amagat ? 'veu' : 'amaga', 18));
    camp.focus();
  });
  return { camp, fila: h('div.fila', null, camp, ull) };
}

export async function confirma(titol, text, accio, classe = 'perill') {
  return (await dialeg({
    titol, cos: h('p', text),
    botons: [{ text: tr('Cancel·la'), valor: false, classe: 'suau' }, { text: accio, valor: true, classe }]
  })) === true;
}

let rellotge;
export function avis(text, tipus = '') {
  let el = document.querySelector('.avis-flotant');
  if (!el) {
    el = h('div.avis-flotant', { role: 'status', popover: 'manual' });
    document.body.append(el);
  }
  el.className = `avis-flotant ${tipus}`;
  el.textContent = text;
  if (el.showPopover) { try { el.hidePopover(); el.showPopover(); } catch { /* ja és visible */ } }
  clearTimeout(rellotge);
  rellotge = setTimeout(() => { try { el.hidePopover(); } catch { el.remove(); } }, 3400);
}

export async function copia(text, fet = tr('Copiat')) {
  try {
    await navigator.clipboard.writeText(text);
    avis(fet);
  } catch {
    dialeg({ titol: tr('Copia-ho a mà'), cos: h('textarea.copia-ma', { readonly: true, rows: 5, onfocus: e => e.target.select() }, text) });
  }
}

export function baixa(blob, nom) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: nom });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export const nomFitxer = (text) => (text || tr('Sociograma')).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(.{60}).*$/u, '$1');

export { dataCurta } from './idioma.js';

export const pocMoviment = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
