// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Service Worker de Pas a pas.
 *  - Comença i acaba l'enregistrament d'una guia (finestra emergent, drecera de teclat o barra de la pàgina).
 *  - Injecta el gravador a la pestanya i el torna a injectar quan la pàgina canvia o es passa a una altra pestanya.
 *  - Fa la captura de pantalla de cada pas (chrome.tabs.captureVisibleTab) i la desa a IndexedDB.
 *  - En acabar, obre l'editor al costat de la pàgina.
 * No es comunica amb cap servidor.
 */
import { deleteGuide, deleteShot, getGuide, newId, putGuide, putShot } from '../shared/db';
import { makeThumb, thumbKeyOf } from '../core/thumb';
import { loadSettings } from '../shared/settings';
import type { Guide, Recording, Step, StepEvent } from '../shared/types';
import { isLang, resolveLang } from '../i18n/lang';

const REC_KEY = 'recording';
const PENDING_KEY = 'pendingStart';
const MAX_STEPS = 300;
const MIN_INTERVAL = 1000 / ((chrome.tabs as unknown as { MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND?: number }).MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND || 2) + 40;

let rec: Recording | null = null;
let recLoaded = false;
let lastShotAt = 0;
let chain: Promise<unknown> = Promise.resolve();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Totes les operacions sobre la guia van en fila, perquè els passos no es trepitgin. */
function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(fn, fn);
  chain = next.catch(() => undefined);
  return next;
}

async function getRec(): Promise<Recording | null> {
  if (!recLoaded) {
    const res = await chrome.storage.session.get(REC_KEY).catch(() => ({}) as Record<string, unknown>);
    rec = ((res as Record<string, Recording | undefined>)[REC_KEY]) ?? null;
    recLoaded = true;
  }
  return rec;
}

async function setRec(next: Recording | null): Promise<void> {
  rec = next;
  recLoaded = true;
  if (next) await chrome.storage.session.set({ [REC_KEY]: next }).catch(() => undefined);
  else await chrome.storage.session.remove(REC_KEY).catch(() => undefined);
  await badge();
}

async function badge(): Promise<void> {
  const r = rec;
  const text = !r ? '' : r.pausedAt ? '❚❚' : String(r.steps);
  await chrome.action.setBadgeText({ text }).catch(() => undefined);
  if (r) await chrome.action.setBadgeBackgroundColor({ color: r.pausedAt ? '#d97706' : '#e11d48' }).catch(() => undefined);
  await chrome.action.setBadgeTextColor?.({ color: '#ffffff' }).catch(() => undefined);
}

function restricted(url?: string): boolean {
  if (!url) return true;
  return (
    /^(chrome|chrome-extension|edge|about|devtools|view-source|chrome-search|chrome-untrusted|data|blob):/i.test(url) ||
    /^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore|microsoftedge\.microsoft\.com\/addons)/i.test(url)
  );
}

async function hasHostAccess(): Promise<boolean> {
  return chrome.permissions.contains({ origins: ['<all_urls>'] }).catch(() => false);
}

// ─── Captures de pantalla ─────────────────────────────────────────────────────────────────

async function shoot(windowId: number): Promise<string | undefined> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const wait = lastShotAt + MIN_INTERVAL - Date.now();
    if (wait > 0) await sleep(wait);
    lastShotAt = Date.now();
    try {
      const url = await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
      const blob = await (await fetch(url)).blob();
      const id = `shot-${newId()}`;
      await putShot(id, blob);
      return id;
    } catch {
      await sleep(250);
    }
  }
  return undefined;
}

async function inject(tabId: number): Promise<boolean> {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['recorder.js'] });
    return true;
  } catch {
    return false;
  }
}

function tell(tabId: number, msg: Record<string, unknown>): void {
  chrome.tabs.sendMessage(tabId, msg).catch(() => undefined);
}

function pushState(): void {
  if (rec) tell(rec.tabId, { type: 'pap:state', state: { steps: rec.steps, pausedAt: rec.pausedAt, pausedMs: rec.pausedMs } });
}

// ─── Començar, acabar i descartar ──────────────────────────────────────────────────────────

async function start(tabId: number): Promise<{ ok: boolean; error?: string; guideId?: string }> {
  if (await getRec()) return { ok: false, error: 'busy' };
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab) return { ok: false, error: 'generic' };
  if (restricted(tab.url)) return { ok: false, error: 'restricted' };
  if (!(await hasHostAccess())) return { ok: false, error: 'permission' };
  const settings = await loadSettings();
  const uiLang = resolveLang(settings.lang);
  const lang = settings.guideLang !== 'ui' && isLang(settings.guideLang) ? settings.guideLang : uiLang;
  const now = Date.now();
  const guide: Guide = {
    id: newId(),
    title: '',
    intro: '',
    lang,
    createdAt: now,
    updatedAt: now,
    startUrl: tab.url,
    steps: [],
    imageMode: settings.imageMode,
    showMark: settings.showMark,
    color: settings.color,
    author: settings.author,
    style: settings.style,
    recording: true,
  };
  await putGuide(guide);
  await setRec({
    guideId: guide.id,
    tabId,
    windowId: tab.windowId,
    startedAt: now,
    pausedMs: 0,
    pausedAt: 0,
    steps: 0,
    lang,
    recordTyping: settings.recordTyping,
    lastActionAt: 0,
    lastUrl: tab.url ?? '',
  });
  // Primer pas: la pàgina on comença tot
  await addStep({ id: newId(), kind: 'open', pageTitle: tab.title, url: tab.url, vw: tab.width, vh: tab.height }, true);
  await inject(tabId);
  return { ok: true, guideId: guide.id };
}

async function finish(): Promise<{ ok: boolean; guideId?: string }> {
  const r = await getRec();
  if (!r) return { ok: false };
  await setRec(null);
  tell(r.tabId, { type: 'pap:stop' });
  await chain;
  const guide = await getGuide(r.guideId);
  if (!guide) return { ok: false };
  guide.recording = false;
  guide.updatedAt = Date.now();
  if (!guide.title) guide.title = guide.steps.find((s) => s.pageTitle)?.pageTitle?.slice(0, 90) || '';
  guide.thumb = await makeThumb(guide).catch(() => undefined);
  guide.thumbKey = thumbKeyOf(guide);
  await putGuide(guide);
  const tab = await chrome.tabs.get(r.tabId).catch(() => null);
  await chrome.tabs.create({
    url: chrome.runtime.getURL(`editor.html#${guide.id}`),
    ...(tab ? { index: tab.index + 1, windowId: tab.windowId } : {}),
  });
  return { ok: true, guideId: guide.id };
}

async function discard(): Promise<void> {
  const r = await getRec();
  if (!r) return;
  await setRec(null);
  tell(r.tabId, { type: 'pap:stop' });
  await chain;
  await deleteGuide(r.guideId).catch(() => undefined);
}

async function setPaused(paused: boolean): Promise<void> {
  const r = await getRec();
  if (!r) return;
  if (paused && !r.pausedAt) r.pausedAt = Date.now();
  if (!paused && r.pausedAt) {
    r.pausedMs += Date.now() - r.pausedAt;
    r.pausedAt = 0;
  }
  await setRec(r);
  pushState();
}

/** Miniatura per a la biblioteca: la primera captura on es veu una acció. */
// ─── Passos ───────────────────────────────────────────────────────────────────────────────

async function addStep(step: Omit<Step, 'shot' | 'at'>, takeShot: boolean): Promise<number> {
  const r = await getRec();
  if (!r) return 0;
  if (r.steps >= MAX_STEPS) return r.steps;
  // La captura es fa de seguida, abans que la pàgina canviï; el desament va en fila.
  const shot = takeShot ? await shoot(r.windowId) : undefined;
  return enqueue(async () => {
    const cur = await getRec();
    if (!cur || cur.guideId !== r.guideId) {
      if (shot) await deleteShot(shot);
      return 0;
    }
    const guide = await getGuide(cur.guideId);
    if (!guide) return 0;
    guide.steps.push({ ...step, ...(shot ? { shot } : {}), at: Date.now() } as Step);
    guide.updatedAt = Date.now();
    await putGuide(guide);
    cur.steps = guide.steps.length;
    if (step.kind === 'click' || step.kind === 'key' || step.kind === 'type') cur.lastActionAt = Date.now();
    await setRec(cur);
    return cur.steps;
  });
}

function patchStep(id: string, patch: Partial<Step>): Promise<void> {
  return enqueue(async () => {
    const r = await getRec();
    if (!r) return;
    const guide = await getGuide(r.guideId);
    const step = guide?.steps.find((s) => s.id === id);
    if (!guide || !step) return;
    Object.assign(step, patch);
    await putGuide(guide);
    r.lastActionAt = Date.now();
    await setRec(r);
  });
}

function removeStep(id: string): Promise<void> {
  return enqueue(async () => {
    const r = await getRec();
    if (!r) return;
    const guide = await getGuide(r.guideId);
    const idx = guide?.steps.findIndex((s) => s.id === id) ?? -1;
    if (!guide || idx < 0) return;
    const [gone] = guide.steps.splice(idx, 1);
    if (gone.shot) await deleteShot(gone.shot);
    await putGuide(guide);
    r.steps = guide.steps.length;
    await setRec(r);
    pushState();
  });
}

async function manualCapture(): Promise<void> {
  const r = await getRec();
  if (!r || r.pausedAt) return;
  // El gravador amaga la barra abans de la captura; si no hi és (pàgina protegida), es captura directament
  const done = await chrome.tabs.sendMessage(r.tabId, { type: 'pap:doCapture' }).catch(() => false);
  if (done) return;
  const tab = await chrome.tabs.get(r.tabId).catch(() => null);
  await addStep({ id: newId(), kind: 'capture', pageTitle: tab?.title, url: tab?.url, vw: tab?.width, vh: tab?.height }, true);
  pushState();
}

// ─── Pestanyes: navegació i canvis de pestanya ───────────────────────────────────────────

chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  void (async () => {
    const r = await getRec();
    if (!r || tabId !== r.tabId || info.status !== 'complete') return;
    await inject(tabId);
    const url = tab.url ?? '';
    if (r.pendingSwitch) {
      r.pendingSwitch = false;
      r.lastUrl = url;
      await setRec(r);
      if (!r.pausedAt) await addStep({ id: newId(), kind: 'switch', pageTitle: tab.title, url, vw: tab.width, vh: tab.height }, true);
      pushState();
      return;
    }
    const changed = url && url !== r.lastUrl;
    r.lastUrl = url;
    await setRec(r);
    // Adreça escrita a mà o marcador: no la provoca cap clic recent
    if (changed && !r.pausedAt && Date.now() - r.lastActionAt > 4000 && !restricted(url)) {
      await addStep({ id: newId(), kind: 'open', pageTitle: tab.title, url, vw: tab.width, vh: tab.height }, true);
      pushState();
    }
  })();
});

chrome.tabs.onActivated.addListener(({ tabId, windowId }) => {
  void (async () => {
    const r = await getRec();
    if (!r || windowId !== r.windowId || tabId === r.tabId) return;
    tell(r.tabId, { type: 'pap:stop' });
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    r.tabId = tabId;
    r.lastUrl = tab?.url ?? '';
    if (!tab || tab.status !== 'complete') {
      r.pendingSwitch = true;
      await setRec(r);
      return;
    }
    await setRec(r);
    await inject(tabId);
    if (!r.pausedAt && !restricted(tab.url)) {
      await sleep(150);
      await addStep({ id: newId(), kind: 'switch', pageTitle: tab.title, url: tab.url, vw: tab.width, vh: tab.height }, true);
    }
    pushState();
  })();
});

// ─── Missatges ───────────────────────────────────────────────────────────────────────────

type Msg = { type: string; tabId?: number; id?: string; patch?: Partial<Step> } & Partial<StepEvent>;

chrome.runtime.onMessage.addListener((msg: Msg, sender, reply) => {
  if (!msg?.type?.startsWith('pap:')) return false;
  void (async () => {
    const r = await getRec();
    const fromRecTab = !!r && sender.tab?.id === r.tabId;
    switch (msg.type) {
      case 'pap:hello':
        reply(fromRecTab && r ? { recording: true, lang: r.lang, startedAt: r.startedAt, pausedMs: r.pausedMs, pausedAt: r.pausedAt, steps: r.steps, recordTyping: r.recordTyping } : { recording: false });
        return;
      case 'pap:step': {
        if (!fromRecTab || !msg.step || r!.pausedAt) return reply({ ok: false });
        const steps = await addStep(msg.step, !!msg.shoot);
        void badge();
        return reply({ ok: steps > 0, steps });
      }
      case 'pap:patch':
        if (fromRecTab && msg.id && msg.patch) await patchStep(msg.id, msg.patch);
        return reply({ ok: true });
      case 'pap:remove':
        if (fromRecTab && msg.id) await removeStep(msg.id);
        return reply({ ok: true });
      case 'pap:pause':
      case 'pap:resume':
        await setPaused(msg.type === 'pap:pause');
        return reply({ ok: true });
      case 'pap:finish':
        return reply(await finish());
      case 'pap:discard':
        await discard();
        return reply({ ok: true });
      case 'pap:capture':
        await manualCapture();
        return reply({ ok: true });
      case 'pap:start':
        return reply(await start(msg.tabId ?? -1));
      case 'pap:status':
        return reply(r ? { recording: true, ...r } : { recording: false });
      default:
        return reply({ ok: false });
    }
  })();
  return true;
});

chrome.commands.onCommand.addListener((command, tab) => {
  void (async () => {
    const r = await getRec();
    if (command === 'toggle-recording') {
      if (r) await finish();
      else if (tab?.id !== undefined) {
        const res = await start(tab.id);
        if (!res.ok && res.error === 'permission') await chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html#permis') });
      }
    } else if (command === 'manual-capture' && r) {
      await manualCapture();
    }
  })();
});

// Permís concedit des de la finestra emergent: si la finestra s'ha tancat, l'enregistrament comença igualment.
chrome.permissions.onAdded.addListener(() => {
  void (async () => {
    const res = (await chrome.storage.session.get(PENDING_KEY).catch(() => ({}))) as Record<string, { tabId: number; at: number } | undefined>;
    const pending = res[PENDING_KEY];
    await chrome.storage.session.remove(PENDING_KEY).catch(() => undefined);
    if (pending && Date.now() - pending.at < 120000 && !(await getRec())) {
      await chrome.tabs.update(pending.tabId, { active: true }).catch(() => undefined);
      await start(pending.tabId);
    }
  })();
});

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') void chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
});

chrome.runtime.onStartup.addListener(() => void badge());

// Per a les proves automàtiques
(globalThis as unknown as { pasapas: unknown }).pasapas = { start, finish, discard, getRec, setPaused, manualCapture };
