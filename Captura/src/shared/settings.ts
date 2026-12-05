// SPDX-License-Identifier: AGPL-3.0-or-later
/** Preferències de Captura, desades a chrome.storage.local. L'extensió recorda l'última configuració. */
import type { Settings } from './types';

export const SETTINGS_KEY = 'captura_settings_v1';

export const DEFAULT_SETTINGS: Settings = {
  lang: 'auto',
  imageFormat: 'png',
  pdf: {
    paper: 'a4',
    orientation: 'portrait',
    margins: 'narrow',
    header: true,
    pageNumbers: true,
    textLayer: true,
    smartBreaks: true,
    lossless: false,
    inkSaver: false,
  },
  keepHistory: true,
  historyMax: 30,
  preload: true,
  hideFixed: true,
  delay: 0,
  imageSplit: false,
};

export async function loadSettings(): Promise<Settings> {
  try {
    const res = await chrome.storage.local.get(SETTINGS_KEY);
    const saved = (res?.[SETTINGS_KEY] ?? {}) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...saved, pdf: { ...DEFAULT_SETTINGS.pdf, ...(saved.pdf ?? {}) } };
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await loadSettings();
  const next: Settings = { ...current, ...patch, pdf: { ...current.pdf, ...(patch.pdf ?? {}) } };
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}
