// SPDX-License-Identifier: AGPL-3.0-or-later
/** Petites peces d'interfície compartides per les pàgines de l'extensió. */
import { loadSettings, saveSettings } from './settings';
import { LANGUAGES, getLang, setLang, t } from '../i18n';

let toastEl: HTMLElement | null = null;
let toastTimer = 0;

export function toast(message: string, kind: 'info' | 'error' = 'info', ms = 2600): void {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = message;
  toastEl.classList.toggle('error', kind === 'error');
  toastEl.classList.add('show');
  window.clearTimeout(toastTimer);
  if (ms > 0) toastTimer = window.setTimeout(() => toastEl?.classList.remove('show'), ms);
}

export function hideToast(): void {
  toastEl?.classList.remove('show');
}

/** Llegeix l'idioma triat i el fixa abans de pintar la pàgina. */
let beforeLangReload: (() => Promise<unknown>) | null = null;

/** Feina que cal acabar abans de recarregar la pàgina per canviar d'idioma (p. ex. desar els canvis de l'editor). */
export function onBeforeLangReload(fn: () => Promise<unknown>): void {
  beforeLangReload = fn;
}

export async function initLang(): Promise<void> {
  const s = await loadSettings();
  setLang(s.lang);
}

/**
 * Omple els espais comuns de les pàgines: el selector d'idioma (.lang-slot) i el peu de llicència (.cc-foot).
 * S'ha de cridar abans de substituir els [data-icon].
 */
export function mountChrome(): void {
  document.querySelectorAll<HTMLElement>('.lang-slot').forEach((slot) => {
    // A l'editor hi ha també l'idioma de la guia: aquest s'anomena «Extensió» perquè no es confonguin
    const ext = slot.dataset.ext !== undefined;
    const label = ext ? t('lang_extLong') : t('settings_lang');
    slot.innerHTML = `<label class="lang-pick" title="${escapeHtml(label)}"><span data-icon="globe"></span>${ext ? `<span class="lbl lp-lbl">${escapeHtml(t('lang_ext'))}</span><span class="lbl-short">${escapeHtml(t('lang_extShort'))}</span>` : ''}<select aria-label="${escapeHtml(label)}">`
      + LANGUAGES.map((l) => `<option value="${l.code}" lang="${l.code}">${escapeHtml(l.name)}</option>`).join('')
      + `</select></label>`;
    const sel = slot.querySelector('select')!;
    sel.value = getLang();
    sel.addEventListener('change', async () => {
      await saveSettings({ lang: sel.value });
      await beforeLangReload?.().catch(() => undefined);
      location.reload();
    });
  });
  document.querySelectorAll<HTMLElement>('.cc-foot').forEach((f) => {
    const name = `<a href="${AUTHOR_URL}" target="_blank" rel="noopener noreferrer">Felip Sarroca</a>`;
    const lic = `<a href="${LICENSE_URL}" target="_blank" rel="noopener noreferrer">CC BY-NC-SA 4.0</a>`;
    f.innerHTML = `<a class="cc-img" href="${LICENSE_URL}" target="_blank" rel="noopener noreferrer" aria-label="Creative Commons BY-NC-SA 4.0"><img src="./cc-by-nc-sa.png" alt="Creative Commons BY-NC-SA" width="66" height="23" /></a>`
      + `<div><p>${t('footer_by', { name })}</p><p>${t('footer_license', { lic })}</p></div>`;
  });
}

export const FEEDBACK_URL = 'https://github.com/felipsarroca/util-apps/issues/new?template=pas-a-pas.yml';
/** Enllaç curt de la web de Pas a pas. */
export const HOME_URL = 'https://ja.cat/pas-a-pas';
export const SITE_URL = 'https://felipsarroca.github.io/util-apps/Pas-a-pas/';
/** Vídeo de presentació (ocult a YouTube). S'obre en una pestanya: YouTube no es pot incrustar bé en una pàgina d'extensió. */
export const VIDEO_URL = 'https://www.youtube.com/watch?v=qDOZf7f1J60';
export const AUTHOR_URL = 'https://ja.cat/felipsarroca';
export const LICENSE_URL = 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ca';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (html) e.innerHTML = html;
  return e;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
