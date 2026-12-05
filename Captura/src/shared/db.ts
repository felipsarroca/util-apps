// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Emmagatzematge local (IndexedDB) de les captures. Res no surt de l'ordinador.
 *   captures: metadades (CaptureMeta)
 *   shots:    preses de pantalla en PNG, clau [captureId, index]
 *   edits:    canvis fets a l'editor (EditState), clau captureId
 *   docs:     documents nets (CleanDoc)
 */
import type { CaptureMeta, CleanDoc, EditState } from './types';

const DB_NAME = 'captura';
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('captures')) db.createObjectStore('captures', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('shots')) db.createObjectStore('shots');
      if (!db.objectStoreNames.contains('edits')) db.createObjectStore('edits');
      if (!db.objectStoreNames.contains('docs')) db.createObjectStore('docs', { keyPath: 'id' });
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

export async function putShot(captureId: string, index: number, blob: Blob): Promise<void> {
  await done((await store('shots', 'readwrite')).put(blob, [captureId, index]));
}

export async function getShot(captureId: string, index: number): Promise<Blob | undefined> {
  return done((await store('shots')).get([captureId, index])) as Promise<Blob | undefined>;
}

export async function putCapture(meta: CaptureMeta): Promise<void> {
  await done((await store('captures', 'readwrite')).put(meta));
}

export async function getCapture(id: string): Promise<CaptureMeta | undefined> {
  return done((await store('captures')).get(id)) as Promise<CaptureMeta | undefined>;
}

/** Totes les captures, de la més nova a la més antiga, sense les dades pesants. */
export async function listCaptures(): Promise<CaptureMeta[]> {
  const all = (await done((await store('captures')).getAll())) as CaptureMeta[];
  return all
    .map((m) => ({ ...m, words: [], links: [], hints: { blocks: [], heads: [] } }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteCapture(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(['captures', 'shots', 'edits'], 'readwrite');
  tx.objectStore('captures').delete(id);
  tx.objectStore('edits').delete(id);
  tx.objectStore('shots').delete(IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]));
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Esborra les preses d'una captura que no s'ha arribat a completar. */
export async function deleteShots(id: string): Promise<void> {
  await done((await store('shots', 'readwrite')).delete(IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER])));
}

export async function getEdits(id: string): Promise<EditState | undefined> {
  return done((await store('edits')).get(id)) as Promise<EditState | undefined>;
}

export async function putEdits(id: string, edits: EditState): Promise<void> {
  await done((await store('edits', 'readwrite')).put(edits, id));
}

/** Manté com a màxim `max` captures (esborra les més antigues). */
export async function pruneCaptures(max: number, keepId?: string): Promise<void> {
  const all = await listCaptures();
  const extra = all.filter((m) => m.id !== keepId).slice(Math.max(0, max - 1));
  for (const m of extra) await deleteCapture(m.id);
}

export async function putDoc(doc: CleanDoc): Promise<void> {
  await done((await store('docs', 'readwrite')).put(doc));
}

export async function getDoc(id: string): Promise<CleanDoc | undefined> {
  return done((await store('docs')).get(id)) as Promise<CleanDoc | undefined>;
}

/** Els documents nets només es guarden mentre calen: es conserven els 10 més recents. */
export async function pruneDocs(keep = 10): Promise<void> {
  const all = (await done((await store('docs')).getAll())) as CleanDoc[];
  all.sort((a, b) => b.createdAt - a.createdAt);
  const s = await store('docs', 'readwrite');
  for (const d of all.slice(keep)) s.delete(d.id);
}
