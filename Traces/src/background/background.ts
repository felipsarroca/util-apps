// SPDX-License-Identifier: AGPL-3.0-or-later
import {
  detectGoogleDocForTab,
  docBaseUrl,
  extractGoogleDocForTab,
  fetchHistory,
  makeFrameFetcher,
  parseDocUrl,
  resolveTargetFromEditPage,
  type Fetcher,
} from '../extractor/gdocsExtractor';
import { checkForUpdate } from '../core/updateCheck';
import { analyzeDocumentHistory, toStoredSummary } from '../core/metrics';
import { saveClassSummary } from '../core/classStore';
import { DEFAULT_SETTINGS, type AnalysisSettings, type ClassroomContext, type DocKind } from '../types';
import { loadStoredLang, setLang, t } from '../i18n';
import { parseDriveListUrl } from '../core/driveUrl';

// Comprova si hi ha una versió nova publicada i ho indica amb una insígnia a la icona
async function refreshUpdateBadge(): Promise<void> {
  await loadStoredLang();
  const current = chrome.runtime.getManifest().version;
  const info = await checkForUpdate(current);
  if (info) {
    await chrome.action.setBadgeText({ text: '↑' });
    await chrome.action.setBadgeBackgroundColor({ color: '#F59E0B' });
    await chrome.action.setTitle({
      title: t('action_update', { v: info.version }),
    });
  } else {
    await chrome.action.setBadgeText({ text: '' });
    await chrome.action.setTitle({ title: t('action_title') });
  }
}

chrome.runtime.onInstalled.addListener(() => {
  if (chrome.sidePanel?.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => {});
  }
  void refreshUpdateBadge();
});

chrome.runtime.onStartup.addListener(() => {
  void refreshUpdateBadge();
});

// Clic a la icona de la barra d'extensions:
// - En un fitxer de Google, obre el panell integrat dins del fitxer.
// - En qualsevol altra pestanya (Classroom inclòs), obre el panell lateral de Chrome.
chrome.action.onClicked.addListener((tab) => {
  if (!tab.id) return;
  const tabId = tab.id;
  const isDoc = Boolean(parseDocUrl(tab.url || ''));

  if (!isDoc) {
    chrome.sidePanel?.open({ tabId }).catch(() => {});
    void startPendingTaskFolder(tabId, tab.url);
    // Si el panell ja era obert, no es torna a carregar: l'avisem que miri la pestanya
    // (ara hi té accés pel clic a la icona), per exemple per mostrar «Analitza la carpeta».
    setTimeout(() => notifyActiveTabChanged(tabId, tab.url), 150);
    return;
  }

  void (async () => {
    const toggle = () => chrome.tabs.sendMessage(tabId, { type: 'TRACES_TOGGLE_IN_PAGE_DRAWER' });
    try {
      const resp = await toggle();
      if (resp?.handled) return;
    } catch {
      // La pestanya es va obrir abans d'instal·lar l'extensió: injectem el botó ara
    }
    try {
      await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: ['content.js'] });
      await toggle();
    } catch {
      // Sense accés a la pestanya
    }
  })();
});

async function loadSettings(): Promise<AnalysisSettings> {
  try {
    const res = await chrome.storage.local.get('traces_settings_v1');
    const settings: AnalysisSettings = { ...DEFAULT_SETTINGS, ...(res?.traces_settings_v1 ?? {}) };
    setLang(settings.lang);
    return settings;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/**
 * Per llegir l'historial cal la sessió de Google. Si hi ha alguna pestanya de
 * docs.google.com oberta, la petició es fa des d'allà (mateix origen); si no,
 * directament des del Service Worker amb les galetes de l'usuari.
 */
async function getDocsFetcher(): Promise<Fetcher> {
  const tabs = await chrome.tabs.query({ url: 'https://docs.google.com/*' });
  const usable = tabs.find((t) => t.id && t.status === 'complete' && !t.discarded);
  if (usable?.id) return makeFrameFetcher(usable.id, 0);
  return async (url: string) => {
    try {
      const resp = await fetch(url, { credentials: 'include' });
      return { ok: resp.ok, status: resp.status, body: await resp.text() };
    } catch (err) {
      return { ok: false, status: 0, body: '', errorMessage: String(err) };
    }
  };
}

interface LinkItem {
  url: string;
  docId: string;
  /** 'unknown': fitxer de Drive de tipus desconegut (es prova com a document, presentació i full) */
  kind: DocKind | 'unknown';
  userPrefix: string;
}

const PROBE_KINDS: DocKind[] = ['document', 'presentation', 'spreadsheet'];

let classRunning = false;

/** Només es desen identificadors i noms curts del context de Classroom. */
function cleanContext(ctx: ClassroomContext): ClassroomContext {
  const out: ClassroomContext = {};
  const id = (v: unknown) => (typeof v === 'string' && /^[\w-]{3,64}$/.test(v) ? v : undefined);
  const name = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 80) : undefined);
  if (id(ctx.courseId)) out.courseId = id(ctx.courseId);
  if (id(ctx.taskId)) out.taskId = id(ctx.taskId);
  if (out.courseId && name(ctx.courseName)) out.courseName = name(ctx.courseName);
  if (name(ctx.taskTitle)) out.taskTitle = name(ctx.taskTitle);
  return out;
}

/** Analitza en sèrie els treballs enllaçats en una pàgina de Classroom. */
async function analyzeLinks(tabId: number, items: LinkItem[], context: ClassroomContext = {}): Promise<void> {
  if (classRunning) return;
  classRunning = true;
  const settings = await loadSettings();
  const fetcher = await getDocsFetcher();
  let done = 0;
  try {
    for (const item of items) {
      let summary;
      let error: string | undefined;
      try {
        const { target, kind } = await resolveAnyKind(fetcher, item);
        const history = await fetchHistory(fetcher, target);
        const analysis = analyzeDocumentHistory(history, settings);
        const { taskTitle, ...ctx } = cleanContext(context);
        summary = {
          ...toStoredSummary(analysis, docBaseUrl(kind, item.docId, item.userPrefix) + '/edit'),
          ...ctx,
          ...(taskTitle ? { group: taskTitle } : {}),
        };
        await saveClassSummary(summary);
      } catch (err) {
        error = err instanceof Error ? err.message : String(err);
      }
      done++;
      chrome.tabs
        .sendMessage(tabId, { type: 'TRACES_CLASS_PROGRESS', docId: item.docId, summary, error, done, total: items.length })
        .catch(() => {});
      chrome.runtime.sendMessage({ type: 'TRACES_CLASS_UPDATED', done, total: items.length }).catch(() => {});
    }
  } finally {
    classRunning = false;
  }
}

/** Troba el tipus d'un fitxer de Drive provant els editors de Google (si no se sap). */
async function resolveAnyKind(fetcher: Fetcher, item: LinkItem) {
  const kinds = item.kind === 'unknown' ? PROBE_KINDS : [item.kind];
  let lastErr: unknown = null;
  for (const kind of kinds) {
    try {
      return { target: await resolveTargetFromEditPage(fetcher, kind, item.docId, item.userPrefix), kind };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

/**
 * S'executa dins la pestanya de Google Drive (ha de ser autocontingut): recull els fitxers
 * visibles de la carpeta amb el seu tipus, si es pot saber.
 */
function collectDriveFiles(): { files: Array<{ id: string; kind: string }>; folderName: string } {
  // Drive escriu el tipus al final del text d'ajuda de cada fila: «Nom del fitxer Documents de Google»
  const typeAtEnd: Array<[RegExp, string]> = [
    [/\s(documents de google|documentos de google|google docs|documenti google|documentos google|google dokumentuak)$/i, 'document'],
    [/\s(presentacions de google|presentaciones de google|presentacións de google|google slides|presentazioni google|apresentações google|google aurkezpenak)$/i, 'presentation'],
    [/\s(fulls de càlcul de google|hojas de cálculo de google|follas de cálculo de google|google sheets|fogli google|folhas de cálculo google|planilhas google|google kalkulu-orriak)$/i, 'spreadsheet'],
  ];
  const rows: Array<{ id: string; kind: string }> = [];
  const seen = new Set<string>();
  document.querySelectorAll<HTMLElement>('[data-id]').forEach((el) => {
    const id = el.getAttribute('data-id') || '';
    if (id.length < 25 || id.length > 80 || !/^[\w-]+$/.test(id) || seen.has(id)) return;
    if (el.parentElement?.closest(`[data-id="${id}"]`)) return;
    seen.add(id);
    const mime = el.innerHTML.match(/vnd\.google-apps\.(document|presentation|spreadsheet)/);
    let kind = mime ? mime[1] : '';
    if (!kind) {
      const tips = Array.from(el.querySelectorAll('[data-tooltip],[aria-label]')).map((n) =>
        (n.getAttribute('data-tooltip') || n.getAttribute('aria-label') || '').trim()
      );
      for (const tip of tips) {
        const hit = typeAtEnd.find(([re]) => re.test(tip));
        if (hit) {
          kind = hit[1];
          break;
        }
      }
    }
    rows.push({ id, kind });
  });
  // Si s'ha reconegut algun tipus, la resta de files no són de Google (carpetes, PDF...).
  // Si no se n'ha reconegut cap (idioma desconegut), es proven totes.
  const known = rows.filter((r) => r.kind);
  const files = known.length ? known : rows.map((r) => ({ id: r.id, kind: 'unknown' })).slice(0, 40);
  const folderName = document.title.replace(/\s*[-–:]\s*Google Drive\s*$/i, '').trim();
  return { files, folderName };
}

/* ── Carpetes de tasques de Classroom ──
 * A «Treball de l'alumne», Classroom no enllaça els documents, però sí la carpeta de la tasca.
 * El botó de Classroom obre aquesta carpeta; quan el docent hi clica la icona de Traces
 * (cosa que dona accés a la pestanya), l'anàlisi comença sola. */
const TASK_FOLDERS_KEY = 'traces_task_folders_v1';
const PENDING_FOLDER_KEY = 'traces_pending_folder_v1';

async function loadTaskFolders(): Promise<Record<string, ClassroomContext & { at?: number }>> {
  try {
    const res = await chrome.storage.local.get(TASK_FOLDERS_KEY);
    return (res?.[TASK_FOLDERS_KEY] as Record<string, ClassroomContext & { at?: number }>) ?? {};
  } catch {
    return {};
  }
}

async function openTaskFolder(url: string, context: ClassroomContext, opener?: chrome.tabs.Tab): Promise<void> {
  const drive = parseDriveListUrl(url);
  if (!drive) return;
  const folders = await loadTaskFolders();
  folders[drive.listId] = { ...cleanContext(context), at: Date.now() };
  // Només les 80 carpetes més recents
  const keep = Object.entries(folders)
    .sort((a, b) => (b[1].at ?? 0) - (a[1].at ?? 0))
    .slice(0, 80);
  await chrome.storage.local.set({ [TASK_FOLDERS_KEY]: Object.fromEntries(keep) });
  const tab = await chrome.tabs.create({
    url,
    ...(opener?.index !== undefined ? { index: opener.index + 1 } : {}),
    ...(opener?.id ? { openerTabId: opener.id } : {}),
  });
  if (!tab.id) return;
  await chrome.storage.session.set({ [PENDING_FOLDER_KEY]: { tabId: tab.id, folderId: drive.listId } });
  await setFolderBadge(tab.id, true);
}

async function setFolderBadge(tabId: number, on: boolean): Promise<void> {
  try {
    await chrome.action.setBadgeText({ tabId, text: on ? '▶' : '' });
    if (on) await chrome.action.setBadgeBackgroundColor({ tabId, color: '#0284C7' });
    await chrome.action.setTitle({ tabId, title: on ? t('drive_pending_title') : t('action_title') });
  } catch {
    // La pestanya ja no existeix
  }
}

async function startPendingTaskFolder(tabId: number, url?: string): Promise<void> {
  try {
    await loadStoredLang();
    const res = await chrome.storage.session.get(PENDING_FOLDER_KEY);
    const pending = res?.[PENDING_FOLDER_KEY] as { tabId: number; folderId: string } | undefined;
    if (!pending || pending.tabId !== tabId) return;
    if (parseDriveListUrl(url)?.listId !== pending.folderId) return;
    await chrome.storage.session.remove(PENDING_FOLDER_KEY);
    await setFolderBadge(tabId, false);
    if (classRunning) return;
    await chrome.storage.local.set({ traces_open_view: { view: 'classe', at: Date.now() } });
    chrome.runtime.sendMessage({ type: 'TRACES_SHOW_CLASS' }).catch(() => {});
    await analyzeDriveFolder(tabId);
  } catch {
    // Sense accés a la pestanya: el docent pot fer servir «Analitza la carpeta» del panell
  }
}

/** Analitza els fitxers de Google d'una carpeta de Drive oberta a la pestanya. */
async function analyzeDriveFolder(tabId: number): Promise<{ ok: boolean; count?: number; error?: string }> {
  const tab = await chrome.tabs.get(tabId);
  const drive = parseDriveListUrl(tab.url);
  if (!drive) return { ok: false, error: 'NO_FOLDER' };
  const { userPrefix, listId: folderId } = drive;
  const [res] = await chrome.scripting.executeScript({ target: { tabId }, func: collectDriveFiles });
  const data = res?.result as ReturnType<typeof collectDriveFiles> | undefined;
  const files = (data?.files ?? []).slice(0, 120);
  if (!files.length) return { ok: true, count: 0 };
  // Primer els de tipus conegut; els desconeguts es proven al final
  files.sort((a, b) => Number(a.kind === 'unknown') - Number(b.kind === 'unknown'));
  const items: LinkItem[] = files.map((f) => ({
    url: '',
    docId: f.id,
    kind: f.kind as LinkItem['kind'],
    userPrefix,
  }));
  const folderName = data?.folderName || 'Google Drive';
  // Carpeta d'una tasca de Classroom: es desa amb el curs i la tasca, com des de Classroom
  const fromClassroom = (await loadTaskFolders())[folderId];
  void analyzeLinks(
    tabId,
    items,
    fromClassroom?.courseId
      ? { ...fromClassroom, taskTitle: fromClassroom.taskTitle || folderName }
      : {
          courseId: `drv-${folderId}`.slice(0, 64),
          courseName: `Drive · ${folderName}`,
          taskId: folderId.slice(0, 64),
          taskTitle: folderName,
        }
  );
  return { ok: true, count: items.length };
}

// La interfície incrustada i els content scripts deleguen aquí les tasques privilegiades
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'TRACES_BG_DETECT_DOC') {
    detectGoogleDocForTab(sender.tab?.id)
      .then((candidate) => sendResponse({ ok: true, candidate }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (msg?.type === 'TRACES_BG_EXTRACT_DOC') {
    loadStoredLang()
      .then(() => extractGoogleDocForTab(sender.tab?.id))
      .then((history) => sendResponse({ ok: true, history }))
      .catch((err) =>
        sendResponse({
          ok: false,
          code: err?.code || 'UNKNOWN',
          message: err instanceof Error ? err.message : String(err),
        })
      );
    return true;
  }

  // La reproducció a pantalla completa torna a llegir l'historial si no cabia a la memòria de sessió
  if (msg?.type === 'TRACES_BG_FETCH_HISTORY') {
    void (async () => {
      try {
        await loadStoredLang();
        const fetcher = await getDocsFetcher();
        const target = await resolveTargetFromEditPage(fetcher, msg.kind, String(msg.docId), String(msg.userPrefix || ''));
        const history = await fetchHistory(fetcher, target);
        sendResponse({ ok: true, history });
      } catch (err) {
        sendResponse({ ok: false, message: err instanceof Error ? err.message : String(err) });
      }
    })();
    return true;
  }

  if (msg?.type === 'TRACES_BG_ANALYZE_DRIVE' && typeof msg.tabId === 'number') {
    if (classRunning) {
      sendResponse({ ok: false, error: 'BUSY' });
      return false;
    }
    analyzeDriveFolder(msg.tabId)
      .then(sendResponse)
      .catch((err) => sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) }));
    return true;
  }

  if (msg?.type === 'TRACES_BG_OPEN_TASK_FOLDER' && typeof msg.url === 'string') {
    void loadStoredLang()
      .then(() => openTaskFolder(msg.url, msg.context ?? {}, sender.tab))
      .catch(() => {});
    sendResponse({ ok: true });
    return false;
  }

  if (msg?.type === 'TRACES_BG_ANALYZE_LINKS' && sender.tab?.id) {
    const tabId = sender.tab.id;
    // Obre el panell lateral amb la taula de la classe (si Chrome ho permet en aquest moment)
    void chrome.storage.local.set({ traces_open_view: { view: 'classe', at: Date.now() } });
    chrome.sidePanel?.open({ tabId }).catch(() => {});
    chrome.runtime.sendMessage({ type: 'TRACES_SHOW_CLASS' }).catch(() => {});
    void analyzeLinks(tabId, Array.isArray(msg.items) ? msg.items : [], msg.context ?? {});
    sendResponse({ ok: true });
    return false;
  }

  if (msg?.type === 'TRACES_BG_FILL_COMMENT') {
    void (async () => {
      let tabId = sender.tab?.id;
      if (!tabId) {
        const [active] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        tabId = active?.id;
      }
      if (!tabId) {
        sendResponse({ ok: false });
        return;
      }
      try {
        const resp = await chrome.tabs.sendMessage(
          tabId,
          { type: 'TRACES_FILL_PRIVATE_COMMENT', text: msg.text },
          { frameId: 0 }
        );
        sendResponse({ ok: Boolean(resp?.ok) });
      } catch {
        sendResponse({ ok: false });
      }
    })();
    return true;
  }

  if (msg?.type === 'TRACES_REFRESH_UPDATE_BADGE') {
    void refreshUpdateBadge();
  }

  return false;
});

function notifyActiveTabChanged(tabId: number, url?: string): void {
  chrome.runtime.sendMessage({ type: 'TRACES_TAB_CHANGED', tabId, url: url || '' }).catch(() => {});
}

chrome.tabs.onActivated.addListener((activeInfo) => {
  chrome.tabs.get(activeInfo.tabId, (tab) => {
    if (chrome.runtime.lastError) return;
    notifyActiveTabChanged(activeInfo.tabId, tab?.url);
  });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (tab.active && (changeInfo.status === 'complete' || changeInfo.url)) {
    notifyActiveTabChanged(tabId, tab.url);
  }
});

// Si es canvia l'idioma a les opcions, actualitza el text de la icona
chrome.storage.onChanged.addListener((changes, area) => {
  const change = changes.traces_settings_v1;
  if (area !== 'local' || !change) return;
  if ((change.oldValue as { lang?: string } | undefined)?.lang !== (change.newValue as { lang?: string } | undefined)?.lang) {
    void refreshUpdateBadge();
  }
});
