// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Emmagatzematge local (IndexedDB) de les guies. Res no surt de l'ordinador.
 *   guides: guies amb els passos (Guide)
 *   shots:  captures de pantalla (Blob), clau = identificador de la captura
 */
import type { Guide } from './types';

const DB_NAME = 'pasapas';
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('guides')) db.createObjectStore('guides', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('shots')) db.createObjectStore('shots');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function store(name: string, mode: IDBTransactionMode = 'readonly'): Promise<IDBObjectStore> {
  const db = await openDb();
  return db.transaction(name, mode).objectStore(name);
}

export function newId(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  return `${stamp}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function putShot(id: string, blob: Blob): Promise<void> {
  await done((await store('shots', 'readwrite')).put(blob, id));
}

export async function getShot(id: string): Promise<Blob | undefined> {
  return done((await store('shots')).get(id)) as Promise<Blob | undefined>;
}

export async function deleteShot(id: string): Promise<void> {
  await done((await store('shots', 'readwrite')).delete(id));
}

export async function putGuide(guide: Guide): Promise<void> {
  await done((await store('guides', 'readwrite')).put(guide));
}

export async function getGuide(id: string): Promise<Guide | undefined> {
  return done((await store('guides')).get(id)) as Promise<Guide | undefined>;
}

/** Totes les guies, de la més recent a la més antiga. */
export async function listGuides(): Promise<Guide[]> {
  const all = (await done((await store('guides')).getAll())) as Guide[];
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Moment en què es va desar una captura, a partir del seu identificador (`shot-AAAAMMDD-HHMMSS-...`). */
function shotTime(id: string): number | null {
  const m = /^shot-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})/.exec(id);
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
}

/**
 * Esborra les captures que ja no fa servir cap guia (imatges substituïdes, passos esborrats o ajuntats...).
 * Només les que fa més de `minAgeMs` que es van desar, perquè «Desfés» encara pugui recuperar les recents.
 * Torna quantes se n'han esborrat.
 */
export async function cleanOrphanShots(minAgeMs = 24 * 3600 * 1000): Promise<number> {
  const guides = await listGuides();
  const used = new Set<string>();
  for (const g of guides) for (const s of g.steps) if (s.shot) used.add(s.shot);
  const keys = (await done((await store('shots')).getAllKeys())) as string[];
  const limit = Date.now() - minAgeMs;
  const old = keys.filter((k) => {
    if (used.has(k)) return false;
    const at = shotTime(String(k));
    return at !== null && at < limit;
  });
  if (!old.length) return 0;
  const db = await openDb();
  const tx = db.transaction('shots', 'readwrite');
  for (const k of old) tx.objectStore('shots').delete(k);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return old.length;
}

/** Esborra la guia i les seves captures. */
export async function deleteGuide(id: string): Promise<void> {
  const guide = await getGuide(id);
  const db = await openDb();
  const tx = db.transaction(['guides', 'shots'], 'readwrite');
  tx.objectStore('guides').delete(id);
  for (const s of guide?.steps ?? []) if (s.shot) tx.objectStore('shots').delete(s.shot);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
