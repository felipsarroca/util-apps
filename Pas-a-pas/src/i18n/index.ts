// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Idiomes de Pas a pas a les pàgines de l'extensió. Per defecte segueix l'idioma del navegador;
 * a les opcions es pot triar un altre idioma (es desa a pasapas_settings_v1.lang).
 * El català és la referència: tests/i18n.test.ts comprova que tots els idiomes tinguin les mateixes claus.
 */
import { ca, type Messages } from './messages/ca';
import { es } from './messages/es';
import { eu } from './messages/eu';
import { gl } from './messages/gl';
import { en } from './messages/en';
import { fr } from './messages/fr';
import { it } from './messages/it';
import { pt } from './messages/pt';
import { INTL_LOCALES, resolveLang, type Lang } from './lang';

export { LANGUAGES, resolveLang, type Lang } from './lang';
export type MsgKey = keyof Messages;

export const DICTS: Record<Lang, Messages> = { ca, es, eu, gl, en, fr, it, pt };

let current: Lang = resolveLang();

export function setLang(pref?: string | null): Lang {
  current = resolveLang(pref);
  if (typeof document !== 'undefined') document.documentElement.lang = current;
  return current;
}

export function getLang(): Lang {
  return current;
}

export function intlLocale(): string {
  return INTL_LOCALES[current];
}

function fill(text: string, params?: Record<string, string | number>): string {
  let out = params ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : text;
  out = out.replace(/ %/g, ' %');
  if (current === 'fr') out = out.replace(/ ([:;!?»])/g, ' $1').replace(/« /g, '« ');
  return out;
}

export function t(key: MsgKey, params?: Record<string, string | number>): string {
  return fill(DICTS[current][key] ?? ca[key] ?? key, params);
}

/** Singular o plural: la clau base ha de tenir variants _one i _other. */
export function tn(base: string, n: number, params?: Record<string, string | number>): string {
  const one = current === 'fr' ? n === 0 || n === 1 : n === 1;
  return t(`${base}_${one ? 'one' : 'other'}` as MsgKey, { n: formatNumber(n), ...params });
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat(intlLocale()).format(n);
}

export function formatDate(d: Date, withTime = false): string {
  return new Intl.DateTimeFormat(intlLocale(), withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'long' }).format(d);
}

/** Aplica les traduccions als elements amb data-i18n, data-i18n-title, data-i18n-aria i data-i18n-placeholder. */
export function applyI18n(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n as MsgKey)));
  root.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => {
    const v = t(el.dataset.i18nTitle as MsgKey);
    el.title = v;
    if (!el.hasAttribute('data-i18n-aria')) el.setAttribute('aria-label', v);
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAria as MsgKey)));
  root.querySelectorAll<HTMLInputElement>('[data-i18n-placeholder]').forEach((el) => (el.placeholder = t(el.dataset.i18nPlaceholder as MsgKey)));
}
