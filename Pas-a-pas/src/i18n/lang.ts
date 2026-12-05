// SPDX-License-Identifier: AGPL-3.0-or-later
/** Detecció de l'idioma, sense diccionaris (perquè el Service Worker i els scripts injectats siguin lleugers). */

export type Lang = 'ca' | 'es' | 'eu' | 'gl' | 'en' | 'fr' | 'it' | 'pt';
export type LangPref = Lang | 'auto';

export const LANG_CODES: Lang[] = ['ca', 'es', 'eu', 'gl', 'en', 'fr', 'it', 'pt'];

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

export const INTL_LOCALES: Record<Lang, string> = {
  ca: 'ca-ES',
  es: 'es-ES',
  eu: 'eu-ES',
  gl: 'gl-ES',
  en: 'en-GB',
  fr: 'fr-FR',
  it: 'it-IT',
  pt: 'pt-PT',
};

export function isLang(code: string): code is Lang {
  return (LANG_CODES as string[]).includes(code);
}

/** Primer idioma del navegador que Pas a pas sap parlar (anglès si no n'hi ha cap). */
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
