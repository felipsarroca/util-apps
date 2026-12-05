// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Identifica l'element sobre el qual s'ha actuat: quin tipus d'element és, com es diu a la pàgina
 * i si conté dades sensibles. Només llegeix el DOM; no modifica res.
 */
import type { Rect, Target } from '../shared/types';

const ACTIONABLE =
  'a[href], button, input, select, textarea, summary, label, [contenteditable=""], [contenteditable="true"], ' +
  '[role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], ' +
  '[role="option"], [role="checkbox"], [role="radio"], [role="switch"], [role="combobox"], [role="textbox"], [role="treeitem"], ' +
  '[role="gridcell"], [role="row"], [onclick], [tabindex]:not([tabindex="-1"])';

/** L'element «actiu» més proper: el botó, l'enllaç o el camp que conté el punt on s'ha fet clic. */
export function actionable(start: Element): Element {
  let el: Element | null = start;
  // Dins d'una etiqueta associada a un camp, el pas és el camp
  for (let depth = 0; el && depth < 8; depth++, el = el.parentElement) {
    if (el.matches(ACTIONABLE)) {
      if (el instanceof HTMLLabelElement && el.control) return el.control;
      return el;
    }
    if (el === document.body) break;
  }
  return start;
}

export function isTextField(el: Element): boolean {
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) {
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'image', 'range', 'color', 'hidden'].includes(el.type);
  }
  const role = el.getAttribute('role');
  return role === 'textbox' || role === 'combobox' && !(el instanceof HTMLSelectElement) || (el as HTMLElement).isContentEditable === true;
}

export function targetOf(el: Element): Target {
  const role = el.getAttribute('role') ?? '';
  const tag = el.tagName.toLowerCase();
  if (role === 'tab') return 'tab';
  if (role.startsWith('menuitem')) return role === 'menuitemcheckbox' ? 'checkbox' : role === 'menuitemradio' ? 'radio' : 'menu';
  if (role === 'option' || role === 'treeitem' || tag === 'option') return 'option';
  if (role === 'checkbox' || role === 'switch') return 'checkbox';
  if (role === 'radio') return 'radio';
  if (tag === 'select' || role === 'listbox') return 'list';
  if (el instanceof HTMLInputElement) {
    if (el.type === 'checkbox') return 'checkbox';
    if (el.type === 'radio') return 'radio';
    if (['button', 'submit', 'reset', 'image'].includes(el.type)) return 'button';
    if (el.type === 'file') return 'button';
  }
  if (isTextField(el)) return 'field';
  if (tag === 'button' || role === 'button' || tag === 'summary') return 'button';
  if (tag === 'a' || role === 'link') return 'link';
  if (tag === 'img' || tag === 'svg') return 'image';
  if (role === 'gridcell' || role === 'row' || tag === 'td' || tag === 'li' || tag === 'p' || /^h[1-6]$/.test(tag) || tag === 'span') return 'text';
  return 'other';
}

const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

const ICON_CLASS = /(^|\s)(material-icons[\w-]*|material-symbols[\w-]*|google-symbols|google-material-icons|icon|icons|fa|fas|far|fab|glyphicon[\w-]*|bi)(\s|$)/i;

/** Text visible de l'element, sense el text de les fonts d'icones («more_vert», «add»...). */
function textOf(el: Element): string {
  const parts: string[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n && parts.join(' ').length < 200; n = walker.nextNode()) {
    const txt = clean(n.textContent);
    if (!txt || /^[\u{E000}-\u{F8FF}]+$/u.test(txt)) continue;
    let skip = false;
    for (let p = n.parentElement; p && p !== el.parentElement; p = p.parentElement) {
      if (p.getAttribute('aria-hidden') === 'true' || ICON_CLASS.test(typeof p.className === 'string' ? p.className : '') || p.tagName === 'STYLE' || p.tagName === 'SCRIPT') {
        skip = true;
        break;
      }
      if (p === el) break;
    }
    if (!skip) parts.push(txt);
  }
  return clean(parts.join(' '));
}

/** Nom accessible simplificat de l'element (el que la persona veu o el que llegiria un lector de pantalla). */
export function labelOf(el: Element): string {
  const aria = clean(el.getAttribute('aria-label'));
  if (aria) return aria;
  const by = el.getAttribute('aria-labelledby');
  if (by) {
    const txt = clean(by.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' '));
    if (txt) return txt;
  }
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    const lab = el.labels?.[0];
    if (lab) {
      const txt = clean(lab.innerText || lab.textContent);
      if (txt) return txt;
    }
    if (el instanceof HTMLInputElement && ['button', 'submit', 'reset'].includes(el.type) && el.value) return clean(el.value);
    const ph = clean(el.getAttribute('placeholder'));
    if (ph) return ph;
  }
  const own = textOf(el);
  if (own && !(isTextField(el) && !(el as HTMLElement).isContentEditable)) return own;
  const img = el.querySelector('img[alt]');
  if (img) {
    const alt = clean(img.getAttribute('alt'));
    if (alt) return alt;
  }
  if (el instanceof HTMLImageElement && el.alt) return clean(el.alt);
  const svgTitle = el.querySelector('svg title');
  if (svgTitle?.textContent) return clean(svgTitle.textContent);
  const title = clean(el.getAttribute('title') || el.getAttribute('data-tooltip') || el.getAttribute('aria-description'));
  if (title) return title;
  // Camps sense etiqueta: el text que tenen just al davant
  if (isTextField(el)) {
    const prev = el.previousElementSibling;
    const txt = prev ? clean(prev.textContent) : '';
    if (txt && txt.length < 60) return txt;
    const name = clean(el.getAttribute('name'));
    if (name && !/^[a-z0-9_-]{20,}$/i.test(name)) return name;
  }
  return '';
}

/** Camps que mai no es guarden: contrasenyes, targetes, codis d'un sol ús, documents d'identitat... */
export function isSensitive(el: Element): boolean {
  if (el instanceof HTMLInputElement) {
    if (['password', 'email', 'tel'].includes(el.type)) return true;
    const ac = (el.autocomplete || '').toLowerCase();
    if (/cc-|one-time-code|password|email|tel|bday|street|postal/.test(ac)) return true;
  }
  const hint = `${el.getAttribute('name') ?? ''} ${el.id} ${el.getAttribute('aria-label') ?? ''} ${el.getAttribute('placeholder') ?? ''}`.toLowerCase();
  return /pass|contrase|contrasenya|pwd|pin\b|card|tarjeta|targeta|cvv|cvc|iban|dni|nif|nie|ssn|token|secret|otp|codi de verificaci|código de verificaci/.test(hint);
}

/** Caixa visible de l'element dins de la finestra (px CSS), retallada als límits de la finestra. */
export function boxOf(el: Element): Rect | undefined {
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return undefined;
  const x = Math.max(0, r.left);
  const y = Math.max(0, r.top);
  const w = Math.min(window.innerWidth, r.right) - x;
  const h = Math.min(window.innerHeight, r.bottom) - y;
  if (w <= 0 || h <= 0) return undefined;
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

/** Clau estable per reconèixer el mateix camp en esdeveniments successius. */
export function fieldKey(el: Element): string {
  const path: string[] = [];
  let e: Element | null = el;
  for (let i = 0; e && i < 6; i++, e = e.parentElement) {
    const parent: Element | null = e.parentElement;
    const idx = parent ? Array.prototype.indexOf.call(parent.children, e) : 0;
    path.push(`${e.tagName}:${idx}`);
  }
  return path.join('/');
}
