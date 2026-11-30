// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Idiomes de Traces. Per defecte segueix l'idioma del navegador; a les Opcions
 * es pot triar un altre idioma (es desa a traces_settings_v1.lang).
 */
import { ca, type Messages } from './messages/ca';
import { es } from './messages/es';
import { en } from './messages/en';
import { it } from './messages/it';
import { eu } from './messages/eu';
import { gl } from './messages/gl';
import { pt } from './messages/pt';
import { fr } from './messages/fr';

export type Lang = 'ca' | 'es' | 'en' | 'it' | 'eu' | 'gl' | 'pt' | 'fr';
export type LangPref = Lang | 'auto';
export type MsgKey = keyof Messages;
type PluralBase = { [K in MsgKey]: K extends `${infer B}_one` ? B : never }[MsgKey];

const DICTS: Record<Lang, Messages> = { ca, es, en, it, eu, gl, pt, fr };

/** Noms dels idiomes en la seva pròpia llengua, per al selector. */
export const LANGUAGES: Array<{ code: Lang; name: string }> = [
  { code: 'ca', name: 'Català' },
  { code: 'es', name: 'Castellano' },
  { code: 'eu', name: 'Euskara' },
  { code: 'gl', name: 'Galego' },
  { code: 'en', name: 'English' },
  { code: 'fr', name: 'Français' },
  { code: 'it', name: 'Italiano' },
  { code: 'pt', name: 'Português' },
];

const INTL_LOCALES: Record<Lang, string> = {
  ca: 'ca-ES',
  es: 'es-ES',
  en: 'en-GB',
  it: 'it-IT',
  eu: 'eu-ES',
  gl: 'gl-ES',
  pt: 'pt-PT',
  fr: 'fr-FR',
};

function isLang(code: string): code is Lang {
  return code in DICTS;
}

/** Primer idioma del navegador que Traces sap parlar (anglès si no n'hi ha cap). */
export function detectBrowserLang(): Lang {
  const list: string[] = [];
  try {
    if (typeof navigator !== 'undefined') list.push(...(navigator.languages ?? []), navigator.language);
  } catch {
    // Sense navigator
  }
  const candidates = list.filter(Boolean);
  if (candidates.length === 0) return 'ca';
  for (const tag of candidates) {
    const base = tag.toLowerCase().split(/[-_]/)[0];
    if (isLang(base)) return base;
  }
  return 'en';
}

export function resolveLang(pref?: string | null): Lang {
  return pref && pref !== 'auto' && isLang(pref) ? pref : detectBrowserLang();
}

let current: Lang = detectBrowserLang();

export function setLang(pref?: string | null): Lang {
  current = resolveLang(pref);
  if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = current;
  return current;
}

export function getLang(): Lang {
  return current;
}

/** Locale per a dates i números (Intl). */
export function intlLocale(): string {
  return INTL_LOCALES[current];
}

function fill(text: string, params?: Record<string, string | number>): string {
  let out = params ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : text;
  // Espai no separable davant de % (i de : ; ! ? en francès) perquè no quedin sols a principi de línia
  out = out.replace(/ %/g, '\u00A0%');
  if (current === 'fr') out = out.replace(/ ([:;!?»])/g, '\u00A0$1').replace(/« /g, '«\u00A0');
  return out;
}

export function t(key: MsgKey, params?: Record<string, string | number>): string {
  return fill(DICTS[current][key] ?? ca[key] ?? key, params);
}

/** Singular o plural segons n ({n} queda substituït). */
export function tn(base: PluralBase, n: number, params?: Record<string, string | number>): string {
  const one = current === 'fr' ? n === 0 || n === 1 : n === 1;
  return t(`${base}_${one ? 'one' : 'other'}` as MsgKey, { n, ...params });
}

/** Llegeix l'idioma triat a les opcions desades (per al Service Worker). */
export async function loadStoredLang(): Promise<Lang> {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      const res = await chrome.storage.local.get('traces_settings_v1');
      return setLang((res?.traces_settings_v1 as { lang?: string } | undefined)?.lang);
    }
  } catch {
    // Ignora
  }
  return setLang();
}
