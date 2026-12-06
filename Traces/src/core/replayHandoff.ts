// SPDX-License-Identifier: AGPL-3.0-or-later
import type { DocKind, RawDocumentHistory } from '../types';

/**
 * Pas de dades del panell a la reproducció a pantalla completa (replay.html).
 * L'historial es desa a chrome.storage.session (només en memòria, s'esborra en
 * tancar Chrome). Si no hi cap, es desa només l'adreça del fitxer i la pàgina el
 * torna a llegir per mitjà del Service Worker.
 */
const PREFIX = 'traces_replay_';

export interface ReplayTarget {
  kind: DocKind;
  docId: string;
  userPrefix: string;
}

export interface ReplayHandoff {
  history?: RawDocumentHistory;
  target?: ReplayTarget;
  bulkThresholdChars: number;
  /** Posició inicial (0 = principi, 1 = final). */
  startRatio: number;
  at: number;
}

function sessionArea(): chrome.storage.StorageArea | null {
  return typeof chrome !== 'undefined' && chrome.storage?.session ? chrome.storage.session : null;
}

export async function openFullReplay(handoff: ReplayHandoff): Promise<void> {
  const area = sessionArea();
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  if (area) {
    // Només es conserva l'última reproducció, perquè no s'acumulin historials grans
    try {
      const old = Object.keys(await area.get(null)).filter((k) => k.startsWith(PREFIX));
      if (old.length) await area.remove(old);
    } catch {
      // Ignora
    }
    try {
      await area.set({ [PREFIX + id]: handoff });
    } catch {
      const { history: _omit, ...light } = handoff;
      await area.set({ [PREFIX + id]: light });
    }
  }
  const url = chrome.runtime.getURL(`replay.html?id=${id}`);
  try {
    await chrome.tabs.create({ url });
  } catch {
    window.open(url, '_blank', 'noopener');
  }
}

export async function loadReplayHandoff(id: string): Promise<ReplayHandoff | null> {
  const area = sessionArea();
  if (!area || !id) return null;
  try {
    const res = await area.get(PREFIX + id);
    return (res?.[PREFIX + id] as ReplayHandoff | undefined) ?? null;
  } catch {
    return null;
  }
}

/** Obre una pàgina de l'extensió (p. ex. el tauler de la classe) en una pestanya nova. */
export async function openExtensionPage(path: string): Promise<void> {
  const url = chrome.runtime.getURL(path);
  try {
    await chrome.tabs.create({ url });
  } catch {
    window.open(url, '_blank', 'noopener');
  }
}
