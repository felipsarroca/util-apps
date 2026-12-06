// SPDX-License-Identifier: AGPL-3.0-or-later
/** Preferències de Pas a pas, desades a chrome.storage.local. */
import type { Settings } from './types';

export const SETTINGS_KEY = 'pasapas_settings_v1';

/** Colors de marca que es poden triar per a les guies (contrast suficient amb el blanc). */
export const COLORS = ['#7c3aed', '#2563eb', '#0d9488', '#ea580c', '#db2777', '#334155'];

export const DEFAULT_SETTINGS: Settings = {
  lang: 'auto',
  guideLang: 'ui',
  recordTyping: false,
  imageMode: 'zoom',
  showMark: true,
  color: COLORS[0],
  author: '',
  style: 'modern',
  exportFormat: 'pdf',
};

export async function loadSettings(): Promise<Settings> {
  try {
    const res = await chrome.storage.local.get(SETTINGS_KEY);
    return { ...DEFAULT_SETTINGS, ...((res?.[SETTINGS_KEY] ?? {}) as Partial<Settings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const next: Settings = { ...(await loadSettings()), ...patch };
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}
