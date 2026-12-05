// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Service Worker de Captura.
 *  - Rep l'ordre de la finestra emergent o d'una drecera de teclat i injecta el motor a la pestanya.
 *  - Fa les preses de pantalla (chrome.tabs.captureVisibleTab) i les desa a IndexedDB.
 *  - En acabar, obre l'editor en una pestanya nova al costat de la pàgina capturada.
 *  - Mode «Document net»: injecta l'extractor de text i obre el document preparat per imprimir.
 * No es comunica amb cap servidor.
 */
import { deleteShots, getDoc, getShot, newId, pruneCaptures, pruneDocs, putCapture, putDoc, putShot } from '../shared/db';
import { loadSettings } from '../shared/settings';
import type { CaptureMeta, CaptureMode, CapturaProgress, CleanDoc } from '../shared/types';
import { resolveLang } from '../i18n/lang';

interface Job {
  jobId: string;
  tabId: number;
  windowId: number;
  tabIndex: number;
  mode: CaptureMode;
  captureId: string;
  shots: number;
  startedAt: number;
}

const jobs = new Map<string, Job>();
let lastShotAt = 0;
const MIN_INTERVAL = 1000 / ((chrome.tabs as unknown as { MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND?: number }).MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND || 2) + 30;
const BRAND = '#0d9488';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ─── Estat de les captures en curs (també a storage.session per si el Service Worker es reinicia) ──

async function saveJob(job: Job): Promise<void> {
  jobs.set(job.jobId, job);
  await chrome.storage.session.set({ [`job:${job.jobId}`]: job }).catch(() => undefined);
}

async function getJob(jobId: string): Promise<Job | undefined> {
  const mem = jobs.get(jobId);
  if (mem) return mem;
  const res = await chrome.storage.session.get(`job:${jobId}`).catch(() => ({}) as Record<string, unknown>);
  const job = (res as Record<string, Job | undefined>)[`job:${jobId}`];
  if (job) jobs.set(jobId, job);
  return job;
}

async function dropJob(jobId: string): Promise<void> {
  jobs.delete(jobId);
  await chrome.storage.session.remove(`job:${jobId}`).catch(() => undefined);
}

const STALE_MS = 15 * 60 * 1000;

async function jobForTab(tabId: number): Promise<Job | undefined> {
  const all = (await chrome.storage.session.get(null).catch(() => ({}))) as Record<string, unknown>;
  const list = [...jobs.values()];
  for (const [k, v] of Object.entries(all)) if (k.startsWith('job:') && !jobs.has((v as Job).jobId)) list.push(v as Job);
  for (const j of list) {
    if (j.tabId !== tabId) continue;
    // Una captura que fa massa que dura s'ha quedat penjada: no ha de bloquejar la pestanya.
    if (Date.now() - (j.startedAt ?? 0) > STALE_MS) {
      await dropJob(j.jobId);
      continue;
    }
    return j;
  }
  return undefined;
}

function progress(p: Omit<CapturaProgress, 'type'>): void {
  chrome.runtime.sendMessage({ type: 'captura:progress', ...p }).catch(() => undefined);
  const text =
    p.phase === 'capturing' && p.total ? `${Math.min(99, Math.round(((p.done ?? 0) / p.total) * 100))}%` : p.phase === 'error' ? '!' : p.phase === 'preparing' || p.phase === 'loading' || p.phase === 'saving' ? '…' : '';
  chrome.action.setBadgeBackgroundColor({ color: p.phase === 'error' ? '#e11d48' : BRAND, tabId: p.tabId }).catch(() => undefined);
  chrome.action.setBadgeText({ text, tabId: p.tabId }).catch(() => undefined);
  if (p.phase === 'error') setTimeout(() => chrome.action.setBadgeText({ text: '', tabId: p.tabId }).catch(() => undefined), 4000);
}

// ─── Pàgines on no es pot injectar res ─────────────────────────────────────────────────────

function restricted(url?: string): boolean {
  if (!url) return true;
  return (
    /^(chrome|chrome-extension|edge|about|devtools|view-source|chrome-search|chrome-untrusted):/i.test(url) ||
    /^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore|microsoftedge\.microsoft\.com\/addons)/i.test(url)
  );
}

// ─── Inici d'una captura ───────────────────────────────────────────────────────────────────

async function begin(tabId: number, mode: CaptureMode): Promise<{ ok: boolean; error?: string }> {
  const tab = await chrome.tabs.get(tabId);
  const existing = await jobForTab(tabId);
  if (existing) return { ok: false, error: 'busy' };
  const settings = await loadSettings();
  const lang = resolveLang(settings.lang);
  const job: Job = {
    jobId: newId(),
    tabId,
    windowId: tab.windowId,
    tabIndex: tab.index,
    mode,
    captureId: newId(),
    shots: 0,
    startedAt: Date.now(),
  };

  if (restricted(tab.url) || tab.url?.startsWith('file:') && !(await chrome.extension.isAllowedFileSchemeAccess())) {
    if (mode !== 'visible') {
      progress({ tabId, phase: 'error', error: 'restricted' });
      return { ok: false, error: 'restricted' };
    }
    if (settings.delay > 0) await badgeCountdown(tabId, settings.delay);
    return directVisible(job, tab);
  }

  await saveJob(job);
  progress({ tabId, phase: 'preparing' });
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    const res = (await chrome.tabs.sendMessage(tabId, {
      type: 'captura:start',
      jobId: job.jobId,
      mode,
      lang,
      preload: settings.preload,
      hideFixed: settings.hideFixed,
      delay: settings.delay,
    })) as { ok: boolean; error?: string } | undefined;
    if (!res?.ok) throw new Error(res?.error || 'no-response');
    return { ok: true };
  } catch (err) {
    await dropJob(job.jobId);
    const error = err instanceof Error ? err.message : String(err);
    // Si no es pot injectar (PDF, pàgina protegida...), com a mínim la part visible
    if (mode === 'visible') {
      if (settings.delay > 0) await badgeCountdown(tabId, settings.delay);
      return directVisible(job, tab);
    }
    progress({ tabId, phase: 'error', error: /cannot|permission|access/i.test(error) ? 'restricted' : error });
    return { ok: false, error };
  }
}

/** On no es pot mostrar res dins de la pàgina, el compte enrere es veu a la icona. */
async function badgeCountdown(tabId: number, seconds: number): Promise<void> {
  for (let n = Math.round(seconds); n > 0; n--) {
    chrome.action.setBadgeBackgroundColor({ color: BRAND, tabId }).catch(() => undefined);
    chrome.action.setBadgeText({ text: String(n), tabId }).catch(() => undefined);
    await sleep(1000);
  }
  chrome.action.setBadgeText({ text: '', tabId }).catch(() => undefined);
}

/** Captura de la part visible sense script (pàgines internes de Chrome, visor de PDF...). */
async function directVisible(job: Job, tab: chrome.tabs.Tab): Promise<{ ok: boolean; error?: string }> {
  try {
    await saveJob(job);
    const res = await shoot(job, 0);
    if (!res.ok) throw new Error(res.error);
    const w = tab.width ?? 1280;
    const h = tab.height ?? 800;
    await finish(job, {
      title: tab.title || tab.url || '',
      url: tab.url || '',
      mode: 'visible',
      width: w,
      height: h,
      shots: [{ index: 0, crop: { x: 0, y: 0, w, h }, dest: { x: 0, y: 0 }, viewportW: w }],
      words: [],
      links: [],
      hints: { blocks: [], heads: [] },
    });
    return { ok: true };
  } catch (err) {
    await dropJob(job.jobId);
    const error = err instanceof Error ? err.message : String(err);
    progress({ tabId: job.tabId, phase: 'error', error });
    return { ok: false, error };
  }
}

// ─── Presa de pantalla ─────────────────────────────────────────────────────────────────────

async function shoot(job: Job, index: number): Promise<{ ok: boolean; error?: string }> {
  const tab = await chrome.tabs.get(job.tabId).catch(() => undefined);
  if (!tab) return { ok: false, error: 'tab-closed' };
  if (!tab.active) return { ok: false, error: 'tab-hidden' };
  for (let attempt = 0; attempt < 5; attempt++) {
    const wait = lastShotAt + MIN_INTERVAL - Date.now();
    if (wait > 0) await sleep(wait);
    lastShotAt = Date.now();
    try {
      const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
      const blob = await (await fetch(dataUrl)).blob();
      await putShot(job.captureId, index, blob);
      job.shots = Math.max(job.shots, index + 1);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND|quota/i.test(msg)) {
        await sleep(700);
        continue;
      }
      return { ok: false, error: /permission|activeTab|all_urls/i.test(msg) ? 'permission' : msg };
    }
  }
  return { ok: false, error: 'rate' };
}

// ─── Final ─────────────────────────────────────────────────────────────────────────────────

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function makeThumb(captureId: string, meta: Omit<CaptureMeta, 'id' | 'createdAt'>): Promise<string | undefined> {
  try {
    const first = meta.shots[0];
    const blob = await getShot(captureId, first.index);
    if (!blob) return undefined;
    const bmp = await createImageBitmap(blob);
    const s = bmp.width / first.viewportW;
    const tw = 320;
    const k = tw / (first.crop.w * s);
    const th = Math.min(220, Math.round(first.crop.h * s * k));
    const canvas = new OffscreenCanvas(tw, th);
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, tw, th);
    ctx.drawImage(bmp, first.crop.x * s, first.crop.y * s, first.crop.w * s, th / k, 0, 0, tw, th);
    bmp.close();
    const out = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.72 });
    return `data:image/jpeg;base64,${toBase64(await out.arrayBuffer())}`;
  } catch {
    return undefined;
  }
}

async function finish(job: Job, partial: Omit<CaptureMeta, 'id' | 'createdAt'>): Promise<void> {
  progress({ tabId: job.tabId, phase: 'saving' });
  const meta: CaptureMeta = { ...partial, id: job.captureId, createdAt: Date.now() };
  meta.thumb = await makeThumb(job.captureId, partial);
  await putCapture(meta);
  const settings = await loadSettings();
  await pruneCaptures(settings.keepHistory ? settings.historyMax : 1, meta.id).catch(() => undefined);
  await dropJob(job.jobId);
  progress({ tabId: job.tabId, phase: 'done' });
  await chrome.tabs.create({
    url: chrome.runtime.getURL(`editor.html#${meta.id}`),
    index: job.tabIndex + 1,
    openerTabId: job.tabId,
    windowId: job.windowId,
  });
}

// ─── Document net ──────────────────────────────────────────────────────────────────────────

async function beginDocument(tabId: number): Promise<{ ok: boolean; error?: string }> {
  const tab = await chrome.tabs.get(tabId);
  if (restricted(tab.url)) {
    progress({ tabId, phase: 'error', error: 'restricted' });
    return { ok: false, error: 'restricted' };
  }
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['reader.js'] });
    const res = (await chrome.tabs.sendMessage(tabId, { type: 'captura:extract' })) as
      | { ok: boolean; doc?: Omit<CleanDoc, 'id' | 'createdAt'>; error?: string }
      | undefined;
    if (!res?.ok || !res.doc) throw new Error(res?.error || 'extract');
    const doc: CleanDoc = { ...res.doc, id: newId(), createdAt: Date.now(), tabId };
    await putDoc(doc);
    await pruneDocs().catch(() => undefined);
    await chrome.tabs.create({ url: chrome.runtime.getURL(`document.html#${doc.id}`), index: tab.index + 1, openerTabId: tabId, windowId: tab.windowId });
    return { ok: true };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    progress({ tabId, phase: 'error', error: /cannot|permission|access/i.test(error) ? 'restricted' : 'extract' });
    return { ok: false, error };
  }
}

/** Des del document net: tornar a la pàgina i triar-ne una part a mà. */
async function pickForDocument(docId: string, docTabId: number): Promise<{ ok: boolean; error?: string }> {
  const doc = await getDoc(docId);
  if (!doc?.tabId) return { ok: false, error: 'no-source' };
  const tab = await chrome.tabs.get(doc.tabId).catch(() => undefined);
  if (!tab) return { ok: false, error: 'source-closed' };
  try {
    await chrome.tabs.update(tab.id!, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true }).catch(() => undefined);
    await chrome.scripting.executeScript({ target: { tabId: tab.id! }, files: ['reader.js'] });
    const settings = await loadSettings();
    await chrome.tabs.sendMessage(tab.id!, { type: 'captura:pick', docId, docTabId, lang: resolveLang(settings.lang) });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// ─── Missatges ─────────────────────────────────────────────────────────────────────────────

type Msg = { type?: string; [k: string]: unknown };

chrome.runtime.onMessage.addListener((msg: Msg, sender, sendResponse) => {
  const reply = (p: Promise<unknown>) => {
    p.then(sendResponse, (err) => sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) }));
    return true;
  };
  switch (msg?.type) {
    case 'captura:begin':
      return reply(begin(msg.tabId as number, msg.mode as CaptureMode));
    case 'captura:document':
      return reply(beginDocument(msg.tabId as number));
    case 'captura:doc-pick':
      return reply(pickForDocument(msg.docId as string, (msg.docTabId as number) ?? sender.tab?.id));
    case 'captura:doc-picked':
      return reply(
        (async () => {
          const doc = await getDoc(msg.docId as string);
          if (!doc) return { ok: false };
          const upd = msg.doc as Partial<CleanDoc>;
          await putDoc({ ...doc, ...upd, id: doc.id, createdAt: doc.createdAt, tabId: doc.tabId });
          const docTabId = msg.docTabId as number;
          const t = await chrome.tabs.get(docTabId).catch(() => undefined);
          if (t?.id) {
            await chrome.tabs.update(t.id, { active: true });
            await chrome.tabs.reload(t.id);
          }
          return { ok: true };
        })(),
      );
    case 'captura:status':
      return reply(
        (async () => {
          const job = await jobForTab(msg.tabId as number);
          return { ok: true, busy: !!job, mode: job?.mode };
        })(),
      );
    case 'captura:cancel':
      return reply(
        (async () => {
          const job = await jobForTab(msg.tabId as number);
          if (job) await chrome.tabs.sendMessage(job.tabId, { type: 'captura:cancel' }).catch(() => undefined);
          return { ok: true };
        })(),
      );
    case 'captura:phase':
      return reply(
        (async () => {
          const job = await getJob(msg.jobId as string);
          if (job) progress({ tabId: job.tabId, phase: msg.phase as CapturaProgress['phase'] });
          return { ok: true };
        })(),
      );
    case 'captura:shoot':
      return reply(
        (async () => {
          const job = await getJob(msg.jobId as string);
          if (!job) return { ok: false, error: 'no-job' };
          progress({ tabId: job.tabId, phase: 'capturing', done: msg.done as number, total: msg.total as number });
          const res = await shoot(job, msg.index as number);
          await saveJob(job);
          return res;
        })(),
      );
    case 'captura:done':
      return reply(
        (async () => {
          const job = await getJob(msg.jobId as string);
          if (!job) return { ok: false };
          await finish(job, msg.meta as Omit<CaptureMeta, 'id' | 'createdAt'>);
          return { ok: true };
        })(),
      );
    case 'captura:failed':
      return reply(
        (async () => {
          const job = await getJob(msg.jobId as string);
          if (!job) return { ok: false };
          await dropJob(job.jobId);
          await deleteShots(job.captureId).catch(() => undefined);
          const error = msg.error as string;
          progress({ tabId: job.tabId, phase: error === 'cancelled' ? 'cancelled' : 'error', error });
          return { ok: true };
        })(),
      );
    default:
      return false;
  }
});

// ─── Dreceres de teclat ────────────────────────────────────────────────────────────────────

chrome.commands.onCommand.addListener((command, tab) => {
  const tabId = tab?.id;
  if (tabId === undefined) return;
  if (command === 'capture-page') void begin(tabId, 'page');
  else if (command === 'capture-visible') void begin(tabId, 'visible');
  else if (command === 'capture-region') void begin(tabId, 'region');
  else if (command === 'clean-document') void beginDocument(tabId);
});

// Si es tanca la pestanya a mitja captura, s'esborra el que s'havia fet.
chrome.tabs.onRemoved.addListener((tabId) => {
  void jobForTab(tabId).then(async (job) => {
    if (!job) return;
    await dropJob(job.jobId);
    await deleteShots(job.captureId).catch(() => undefined);
  });
});

// Si la pestanya canvia de pàgina a mitja captura, també.
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status !== 'loading' || !info.url) return;
  void jobForTab(tabId).then(async (job) => {
    if (!job) return;
    await dropJob(job.jobId);
    await deleteShots(job.captureId).catch(() => undefined);
    progress({ tabId, phase: 'error', error: 'navigated' });
  });
});

// Benvinguda només la primera vegada que s'instal·la (no en actualitzar-la)
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') void chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
});

// Accés per a les proves automatitzades (tests/e2e) i per depurar des de la consola del Service Worker.
(globalThis as unknown as { captura: unknown }).captura = { begin, beginDocument };
