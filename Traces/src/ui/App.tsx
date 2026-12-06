// SPDX-License-Identifier: AGPL-3.0-or-later
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AnalysisSettings, DocumentAnalysis, RawDocumentHistory } from '../types';
import { DEFAULT_SETTINGS } from '../types';
import { analyzeDocumentHistory, computeDeadlineStats, toStoredSummary } from '../core/metrics';
import { DEMO_SCENARIOS } from '../core/demoData';
import { buildSummaryText, exportAnalysisCsv, exportRawJson, printAnalysisReport } from '../core/exporters';
import { loadDueInfo, saveClassSummary, saveManualDue } from '../core/classStore';
import { findDueDateInText, parseLooseDate } from '../core/dates';
import {
  detectActiveGoogleDoc,
  docBaseUrl,
  ExtractionError,
  extractGoogleDocHistory,
  isChromeExtensionContext,
  type ActiveDocCandidate,
  type ExtractionProgress,
} from '../extractor/gdocsExtractor';
import { Icon } from './components/Icon';
import { checkForUpdate, getCurrentVersion, type UpdateInfo } from '../core/updateCheck';
import { SummaryTab } from './components/SummaryTab';
import { TextTab } from './components/TextTab';
import { SessionsAuthorsTab } from './components/SessionsAuthorsTab';
import { SettingsDrawer } from './components/SettingsDrawer';
import { HelpModal } from './components/HelpModal';
import { ClassView } from './components/ClassView';
import { setLang, t, type MsgKey } from '../i18n';
import { Rich } from './rich';
import { openFullReplay } from '../core/replayHandoff';
import { parseDriveListUrl } from '../core/driveUrl';

type TabKey = 'resum' | 'text' | 'sessions';

const STORAGE_KEY = 'traces_settings_v1';

/** Pestanya activa amb una carpeta de Google Drive (visible quan s'ha clicat la icona de Traces). */
async function detectDriveFolderTab(hint?: { tabId?: number; url?: string }): Promise<number | null> {
  try {
    if (typeof chrome === 'undefined' || !chrome.tabs?.query) return null;
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (tab?.id && parseDriveListUrl(tab.url)) return tab.id;
    // Sense permís per llegir l'adreça de la pestanya, ens refiem de la que envia el fons
    if (hint?.tabId && hint.tabId === tab?.id && parseDriveListUrl(hint.url)) return hint.tabId;
    return null;
  } catch {
    return null;
  }
}

/** Pestanya activa amb una tasca de Classroom (instruccions o «Treball de l'alumne»), no el qualificador. */
const CLASSROOM_TASK_RE = /^https:\/\/classroom\.google\.com\/(?:u\/\d+\/)?c\/[\w-]+\/a\/[\w-]+/;

async function detectClassroomTaskTab(hint?: { tabId?: number; url?: string }): Promise<number | null> {
  try {
    if (typeof chrome === 'undefined' || !chrome.tabs?.query) return null;
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (tab?.id && CLASSROOM_TASK_RE.test(tab.url || '')) return tab.id;
    if (hint?.tabId && hint.tabId === tab?.id && CLASSROOM_TASK_RE.test(hint.url || '')) return hint.tabId;
    return null;
  } catch {
    return null;
  }
}

async function loadStoredSettings(): Promise<AnalysisSettings> {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      const res = await chrome.storage.local.get(STORAGE_KEY);
      if (res && res[STORAGE_KEY]) return { ...DEFAULT_SETTINGS, ...res[STORAGE_KEY] };
    } else {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // Ignora errors de lectura
  }
  return DEFAULT_SETTINGS;
}

async function saveStoredSettings(settings: AnalysisSettings): Promise<void> {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.set({ [STORAGE_KEY]: settings });
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    }
  } catch {
    // Ignora errors d'escriptura
  }
}

/** El panell s'ha obert des del botó «Analitza la classe»? */
async function consumeOpenViewFlag(): Promise<boolean> {
  if (new URLSearchParams(window.location.search).get('view') === 'classe') return true;
  if (typeof chrome === 'undefined' || !chrome.storage?.local) return false;
  try {
    const res = await chrome.storage.local.get('traces_open_view');
    const flag = res?.traces_open_view as { view: string; at: number } | undefined;
    if (flag && flag.view === 'classe' && Date.now() - flag.at < 30_000) {
      await chrome.storage.local.remove('traces_open_view');
      return true;
    }
  } catch {
    // Ignora
  }
  return false;
}

const ERROR_TITLE_CODES = new Set(['NO_PERMISSION', 'NO_DOC', 'FORMAT_CHANGED']);

/** Tradueix els textos fixos del peu (fora de React). */
function translateStaticFooter(): void {
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n as MsgKey);
  });
}

export function App() {
  const isEmbeddedInDoc = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('embedded') === '1' && isChromeExtensionContext();
  }, []);

  const [settings, setSettings] = useState<AnalysisSettings>(DEFAULT_SETTINGS);
  const [rawHistory, setRawHistory] = useState<RawDocumentHistory | null>(null);
  const [activeDocCandidate, setActiveDocCandidate] = useState<ActiveDocCandidate | null>(null);
  const [loading, setLoading] = useState<ExtractionProgress | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);

  const [view, setView] = useState<'analisi' | 'classe'>('analisi');
  const [driveTabId, setDriveTabId] = useState<number | null>(null);
  const [driveNote, setDriveNote] = useState<{ text: string; tone: 'info' | 'warn' } | null>(null);
  const [classroomTabId, setClassroomTabId] = useState<number | null>(null);
  const [classroomNote, setClassroomNote] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('resum');
  const [focusedOpId, setFocusedOpId] = useState<number | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [due, setDue] = useState<{ ts: number; source: 'classroom' | 'manual' } | null>(null);

  useEffect(() => {
    if (!isChromeExtensionContext()) return;
    void checkForUpdate(getCurrentVersion()).then(setUpdateInfo);
  }, []);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastAnalyzedDocKeyRef = useRef<string>('');

  // L'idioma s'aplica abans de calcular i pintar res
  setLang(settings.lang);
  useEffect(() => {
    translateStaticFooter();
  }, [settings.lang]);

  const analysis: DocumentAnalysis | null = useMemo(() => {
    if (!rawHistory) return null;
    return analyzeDocumentHistory(rawHistory, settings);
  }, [rawHistory, settings]);

  const deadlineStats = useMemo(
    () => (analysis && due ? computeDeadlineStats(analysis, due.ts) : null),
    [analysis, due]
  );

  // Data de lliurament (Classroom o manual) i resum per a la taula de la classe
  useEffect(() => {
    if (!analysis || analysis.isDemo) {
      setDue(null);
      return;
    }
    let alive = true;
    void (async () => {
      const info = await loadDueInfo(analysis.docId);
      if (!alive) return;
      if (info.manual) setDue({ ts: info.manual, source: 'manual' });
      else {
        const ts = info.text ? findDueDateInText(info.text) ?? parseLooseDate(info.text) : null;
        setDue(ts ? { ts, source: 'classroom' } : null);
      }
    })();
    void saveClassSummary(toStoredSummary(analysis, `${docBaseUrl(analysis.kind, analysis.docId)}/edit`));
    return () => {
      alive = false;
    };
  }, [analysis]);

  const updateSettings = useCallback((partial: Partial<AnalysisSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      void saveStoredSettings(next);
      return next;
    });
  }, []);

  const runLiveExtraction = useCallback(async () => {
    setError(null);
    setShowMore(false);
    setView('analisi');
    setLoading({ phase: 'detectant', message: t('loading_connecting'), percent: 10 });

    try {
      const history = await extractGoogleDocHistory((prog) => setLoading(prog));
      lastAnalyzedDocKeyRef.current = `${history.docId}:${history.tabId || ''}`;
      setRawHistory(history);
      setFocusedOpId(null);
      setActiveTab('resum');
    } catch (err) {
      if (err instanceof ExtractionError) {
        setError({ code: err.code, message: err.message });
      } else {
        setError({
          code: 'UNKNOWN',
          message: err instanceof Error ? err.message : t('err_unexpected'),
        });
      }
    } finally {
      setLoading(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const loaded = await loadStoredSettings();
      if (!mounted) return;
      setSettings(loaded);

      if (await consumeOpenViewFlag()) {
        setView('classe');
        return;
      }

      if (isChromeExtensionContext()) {
        const candidate = await detectActiveGoogleDoc();
        if (!mounted) return;
        setActiveDocCandidate(candidate);
        const crTab = isEmbeddedInDoc ? null : await detectClassroomTaskTab();
        if (!isEmbeddedInDoc) {
          setDriveTabId(await detectDriveFolderTab());
          setClassroomTabId(crTab);
        }
        // A la llista de treballs d'una tasca no s'analitza cap alumne sol: es proposa tota la classe
        if (isEmbeddedInDoc || (candidate && crTab === null)) void runLiveExtraction();
      } else {
        setRawHistory(DEMO_SCENARIOS[0].build());
      }
    })();
    return () => {
      mounted = false;
    };
  }, [runLiveExtraction, isEmbeddedInDoc]);

  useEffect(() => {
    const onWindowMessage = (ev: MessageEvent) => {
      if (ev.data?.type === 'TRACES_REFRESH_REQUEST' && !rawHistory && !loading) void runLiveExtraction();
    };
    window.addEventListener('message', onWindowMessage);
    return () => window.removeEventListener('message', onWindowMessage);
  }, [rawHistory, loading, runLiveExtraction]);

  useEffect(() => {
    if (!isChromeExtensionContext() || !chrome.runtime?.onMessage) return;

    const listener = (msg: { type?: string; tabId?: number; url?: string }) => {
      if (msg?.type === 'TRACES_SHOW_CLASS' && !isEmbeddedInDoc) {
        setView('classe');
        return;
      }
      if (msg?.type !== 'TRACES_TAB_CHANGED') return;
      if (isEmbeddedInDoc) return; // L'iframe incrustat pertany al seu propi fitxer
      void (async () => {
        const candidate = await detectActiveGoogleDoc();
        setActiveDocCandidate(candidate);
        setDriveTabId(await detectDriveFolderTab({ tabId: msg.tabId, url: msg.url }));
        setDriveNote(null);
        const crTab = await detectClassroomTaskTab({ tabId: msg.tabId, url: msg.url });
        setClassroomTabId(crTab);
        setClassroomNote(null);
        if (!candidate || crTab !== null) return;
        const key = `${candidate.docId}:${candidate.tabParam || ''}`;
        if (settings.autoAnalyzeOnSwitch && key !== lastAnalyzedDocKeyRef.current) void runLiveExtraction();
      })();
    };

    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [settings.autoAnalyzeOnSwitch, runLiveExtraction, isEmbeddedInDoc]);

  const loadDemoScenario = (id: string) => {
    const found = DEMO_SCENARIOS.find((d) => d.id === id) ?? DEMO_SCENARIOS[0];
    setError(null);
    setFocusedOpId(null);
    setView('analisi');
    setRawHistory(found.build());
    setActiveTab('resum');
  };

  const analyzeDriveFolder = async () => {
    if (driveTabId === null) return;
    try {
      const resp = await chrome.runtime.sendMessage({ type: 'TRACES_BG_ANALYZE_DRIVE', tabId: driveTabId });
      if (resp?.ok && resp.count > 0) {
        setDriveNote({ text: t('drive_started', { n: resp.count }), tone: 'info' });
        setView('classe');
      } else if (resp?.ok) {
        setDriveNote({ text: t('drive_none'), tone: 'warn' });
      } else {
        setDriveNote({ text: resp?.error === 'BUSY' ? t('drive_busy') : t('drive_error'), tone: 'warn' });
      }
    } catch {
      setDriveNote({ text: t('drive_error'), tone: 'warn' });
    }
  };

  const analyzeWholeClass = async () => {
    if (classroomTabId === null) return;
    const ask = () => chrome.tabs.sendMessage(classroomTabId, { type: 'TRACES_START_CLASS' }, { frameId: 0 });
    let resp: { ok?: boolean; mode?: string } | undefined;
    try {
      resp = await ask();
    } catch {
      // Pàgina oberta abans d'instal·lar o actualitzar Traces: s'hi injecta l'script i es torna a provar
      try {
        await chrome.scripting.executeScript({ target: { tabId: classroomTabId }, files: ['classroom.js'] });
        await new Promise((r) => setTimeout(r, 400));
        resp = await ask();
      } catch {
        resp = undefined;
      }
    }
    if (resp?.ok && resp.mode === 'folder') setClassroomNote(t('cr_folder_opened'));
    else if (resp?.ok) setView('classe');
    else setClassroomNote(t('cr_error'));
  };

  const summaryText = () => (analysis ? buildSummaryText(analysis, deadlineStats) : '');

  const handleCopySummary = async () => {
    if (!analysis) return;
    try {
      await navigator.clipboard.writeText(summaryText());
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      // Sense porta-retalls
    }
  };

  const handleComment = async (): Promise<boolean> => {
    const text = summaryText();
    try {
      const resp = await chrome.runtime.sendMessage({ type: 'TRACES_BG_FILL_COMMENT', text });
      if (resp?.ok) return true;
    } catch {
      // Continua amb el porta-retalls
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Ignora
    }
    return false;
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as RawDocumentHistory;
        if (!parsed || !Array.isArray(parsed.changelog)) throw new Error('JSON');
        setError(null);
        setView('analisi');
        setRawHistory({
          ...parsed,
          docId: parsed.docId || 'importat',
          title: parsed.title || file.name.replace(/\.json$/i, ''),
          firstRev: parsed.firstRev || 1,
          lastRev: parsed.lastRev || parsed.changelog.length,
          userMap: parsed.userMap || {},
        });
        setActiveTab('resum');
      } catch {
        setError({ code: 'IMPORT', message: t('err_import') });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const pendingDifferentDoc =
    !isEmbeddedInDoc &&
    activeDocCandidate &&
    (!rawHistory ||
      rawHistory.isDemo ||
      `${activeDocCandidate.docId}:${activeDocCandidate.tabParam || ''}` !== `${rawHistory.docId}:${rawHistory.tabId || ''}`);

  const canComment = Boolean(activeDocCandidate?.isInsideClassroom) && Boolean(analysis) && !analysis?.isDemo;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-block">
          <span className="brand-mark" aria-hidden="true">
            <img src="./favicon.svg" alt="" width="26" height="26" />
          </span>
          <div className="brand-titles">
            <span className="brand-name">Traces</span>
            {analysis && view === 'analisi' && (
              <span className="doc-title-pill" title={analysis.title}>
                {analysis.isDemo ? t('example_title', { title: analysis.title }) : analysis.title}
              </span>
            )}
          </div>
        </div>

        <div className="topbar-actions">
          {isChromeExtensionContext() && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => void runLiveExtraction()}
              disabled={Boolean(loading)}
              title={t('reanalyze')}
              aria-label={t('reanalyze')}
            >
              <Icon name="refresh" size={15} />
            </button>
          )}

          {analysis && view === 'analisi' && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => printAnalysisReport(analysis, deadlineStats)}
              title={t('report_title')}
              aria-label={t('report')}
            >
              <Icon name="printer" size={15} />
            </button>
          )}

          {!isEmbeddedInDoc && (
            <button
              type="button"
              className={`icon-btn ${view === 'classe' ? 'icon-btn-on' : ''}`}
              onClick={() => setView((v) => (v === 'classe' ? 'analisi' : 'classe'))}
              title={t('class_table')}
              aria-label={t('class_table')}
            >
              <Icon name="table" size={15} />
            </button>
          )}

          {analysis && (
            <div className="dropdown-anchor">
              <button
                type="button"
                className={`icon-btn ${copiedSummary ? 'icon-btn-ok' : ''}`}
                onClick={() => setShowMore((s) => !s)}
                title={t('more_options')}
                aria-label={t('more_options')}
                aria-expanded={showMore}
              >
                <Icon name={copiedSummary ? 'check-circle' : 'more'} size={15} />
              </button>
              {showMore && (
                <div className="dropdown-menu" onMouseLeave={() => setShowMore(false)}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMore(false);
                      void handleCopySummary();
                    }}
                  >
                    <Icon name="copy" size={14} /> {t('copy_summary')}
                  </button>
                  {settings.showAdvanced && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMore(false);
                          exportAnalysisCsv(analysis);
                        }}
                      >
                        <Icon name="file-text" size={14} /> {t('data_csv')}
                      </button>
                      {rawHistory && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowMore(false);
                            exportRawJson(rawHistory);
                          }}
                        >
                          <Icon name="download" size={14} /> {t('history_json')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowMore(false);
                          fileInputRef.current?.click();
                        }}
                      >
                        <Icon name="upload" size={14} /> {t('open_history')}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowMore(false);
                      setShowSettings(true);
                    }}
                  >
                    <Icon name="settings" size={14} /> {t('options')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMore(false);
                      setShowHelp(true);
                    }}
                  >
                    <Icon name="help" size={14} /> {t('help_privacy')}
                  </button>
                </div>
              )}
            </div>
          )}

          {!analysis && (
            <>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowSettings(true)}
                title={t('options')}
                aria-label={t('options')}
              >
                <Icon name="settings" size={15} />
              </button>
              <button type="button" className="icon-btn" onClick={() => setShowHelp(true)} title={t('help')} aria-label={t('help')}>
                <Icon name="help" size={15} />
              </button>
            </>
          )}

          {isEmbeddedInDoc && (
            <>
              <button
                type="button"
                className="icon-btn"
                onClick={() => window.parent.postMessage({ type: 'TRACES_TOGGLE_WIDTH' }, '*')}
                title={t('panel_width_title')}
                aria-label={t('panel_width_aria')}
              >
                <Icon name="maximize" size={14} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => window.parent.postMessage({ type: 'TRACES_CLOSE_DRAWER' }, '*')}
                title={t('close')}
                aria-label={t('close_panel')}
              >
                <Icon name="x" size={16} />
              </button>
            </>
          )}
        </div>
      </header>

      {updateInfo && !updateDismissed && (
        <div className="update-bar" role="status">
          <div className="update-info">
            <strong>{t('update_available', { v: updateInfo.version })}</strong>
            {updateInfo.notes[0] && <span className="truncate">{updateInfo.notes[0]}</span>}
          </div>
          <a className="btn btn-primary btn-xs" href={updateInfo.url} target="_blank" rel="noopener noreferrer">
            {t('update')}
          </a>
          <button type="button" className="icon-btn" onClick={() => setUpdateDismissed(true)} aria-label={t('hide_notice')}>
            <Icon name="x" size={14} />
          </button>
        </div>
      )}

      {view === 'analisi' && pendingDifferentDoc && !loading && (
        <div className="switch-doc-bar">
          <div className="switch-doc-info">
            <span className="live-dot" />
            <span className="truncate">
              <strong>{activeDocCandidate.title}</strong>
            </span>
          </div>
          <button type="button" className="btn btn-primary btn-xs" onClick={() => void runLiveExtraction()}>
            {t('analyze')}
          </button>
        </div>
      )}

      {classroomTabId !== null && !isEmbeddedInDoc && (analysis || loading || error) && view === 'analisi' && (
        <div className="cr-bar" role="region" aria-label={t('cr_title')}>
          <div className="cr-bar-text">
            <strong>{t('cr_title')}</strong>
            <span>{classroomNote ?? t('cr_text')}</span>
          </div>
          {!classroomNote && (
            <button type="button" className="btn cr-bar-btn" onClick={() => void analyzeWholeClass()}>
              <Icon name="users" size={15} /> {t('cr_button')}
            </button>
          )}
        </div>
      )}

      {driveTabId !== null && !isEmbeddedInDoc && !loading && (
        <div className="drive-bar">
          <div className="drive-bar-text">
            <strong>{t('drive_title')}</strong>
            <span>{driveNote ? driveNote.text : t('drive_text')}</span>
          </div>
          <button type="button" className="btn btn-primary btn-xs" onClick={() => void analyzeDriveFolder()}>
            <Icon name="layers" size={13} /> {t('drive_button')}
          </button>
        </div>
      )}

      {view === 'analisi' && analysis?.isDemo && !loading && (
        <div className="demo-bar">
          <span className="demo-tag">
            <Icon name="beaker" size={12} /> {t('example')}
          </span>
          <div className="demo-pills">
            {DEMO_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                className={`demo-pill ${analysis.demoId === sc.id ? 'demo-pill-active' : ''}`}
                onClick={() => loadDemoScenario(sc.id)}
                title={t(`demo_${sc.id}_sub` as MsgKey)}
              >
                {t(`demo_${sc.id}` as MsgKey)}
              </button>
            ))}
          </div>
        </div>
      )}

      <input ref={fileInputRef} type="file" accept=".json,application/json" hidden onChange={handleImportJson} />

      {view === 'classe' ? (
        <main className="panel-content">
          <ClassView onClose={() => setView('analisi')} />
        </main>
      ) : (
        <>
          {loading && (
            <main className="center-state">
              <div className="loader-card">
                <div className="spinner" aria-hidden="true" />
                <h2>{t('analyzing')}</h2>
                <p>{loading.message}</p>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${loading.percent}%` }} />
                </div>
              </div>
            </main>
          )}

          {!loading && error && (
            <div className="error-box" role="alert">
              <div className="error-head">
                <Icon name="alert-triangle" size={16} />
                <strong>{ERROR_TITLE_CODES.has(error.code) ? t(`err_title_${error.code}` as MsgKey) : t('err_title_default')}</strong>
              </div>
              <p>{error.message}</p>
              <div className="error-actions">
                {isChromeExtensionContext() && (
                  <button type="button" className="btn btn-primary btn-xs" onClick={() => void runLiveExtraction()}>
                    <Icon name="refresh" size={13} /> {t('try_again')}
                  </button>
                )}
                <button type="button" className="btn btn-soft btn-xs" onClick={() => loadDemoScenario('mixt')}>
                  <Icon name="beaker" size={13} /> {t('example')}
                </button>
              </div>
            </div>
          )}

          {!loading && !analysis && !error && classroomTabId !== null && !isEmbeddedInDoc && (
            <main className="center-state">
              <div className="welcome-card cr-card">
                <div className="cr-card-icon" aria-hidden="true">
                  <Icon name="users" size={30} />
                </div>
                <h1>{t('cr_title')}</h1>
                <p>{classroomNote ?? t('cr_text')}</p>
                {!classroomNote && (
                  <div className="welcome-actions">
                    <button type="button" className="btn btn-primary cr-card-btn" onClick={() => void analyzeWholeClass()}>
                      <Icon name="users" size={16} /> {t('cr_button')}
                    </button>
                  </div>
                )}
                <p className="cr-card-hint">{t('cr_one_hint')}</p>
              </div>
            </main>
          )}

          {!loading && !analysis && !error && (classroomTabId === null || isEmbeddedInDoc) && (
            <main className="center-state">
              <div className="welcome-card">
                <div className="welcome-icon">
                  <img src="./favicon.svg" alt="" width="48" height="48" />
                </div>
                <h1>{t('welcome_title')}</h1>
                <div className="welcome-kinds" aria-label={t('file_types')}>
                  <span>
                    <Icon name="file-text" size={15} /> {t('kind_documents')}
                  </span>
                  <span>
                    <Icon name="slides" size={15} /> {t('kind_presentations')}
                  </span>
                  <span>
                    <Icon name="grid" size={15} /> {t('kind_sheets')}
                  </span>
                </div>
                <p>
                  <Rich text={t('welcome_text')} />
                </p>
                <div className="welcome-actions">
                  <button type="button" className="btn btn-primary" onClick={() => void runLiveExtraction()}>
                    <Icon name="refresh" size={15} /> {t('analyze_tab')}
                  </button>
                  <button type="button" className="btn btn-soft" onClick={() => loadDemoScenario('mixt')}>
                    <Icon name="beaker" size={15} /> {t('example')}
                  </button>
                </div>
              </div>
            </main>
          )}

          {!loading && analysis && (
            <>
              <nav className="tabs-nav" aria-label={t('sections')}>
                <button
                  type="button"
                  className={`tab-btn ${activeTab === 'resum' ? 'tab-active' : ''}`}
                  onClick={() => setActiveTab('resum')}
                >
                  {t('tab_summary')}
                </button>
                <button
                  type="button"
                  className={`tab-btn ${activeTab === 'text' ? 'tab-active' : ''}`}
                  onClick={() => setActiveTab('text')}
                >
                  {analysis.kind === 'spreadsheet' ? t('tab_data') : t('tab_text')}
                  {(analysis.kind === 'spreadsheet' ? analysis.sheet?.pastes.length ?? 0 : analysis.bulkInsertions.length) > 0 && (
                    <span className="tab-count tabular">
                      {analysis.kind === 'spreadsheet' ? analysis.sheet?.pastes.length : analysis.bulkInsertions.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  className={`tab-btn ${activeTab === 'sessions' ? 'tab-active' : ''}`}
                  onClick={() => setActiveTab('sessions')}
                >
                  {t('tab_sessions')}
                </button>
              </nav>

              <main className="panel-content">
                {activeTab === 'resum' && (
                  <SummaryTab
                    analysis={analysis}
                    deadline={deadlineStats}
                    deadlineSource={due?.source ?? null}
                    onSetDeadline={(ts) => {
                      setDue(ts ? { ts, source: 'manual' } : null);
                      if (!analysis.isDemo) void saveManualDue(analysis.docId, ts);
                    }}
                    canComment={canComment}
                    onComment={handleComment}
                    onJumpToText={(opId) => {
                      setFocusedOpId(opId ?? null);
                      setActiveTab('text');
                    }}
                    onJumpToSessions={() => setActiveTab('sessions')}
                  />
                )}

                {activeTab === 'text' && (
                  <TextTab
                    analysis={analysis}
                    focusedOpId={focusedOpId}
                    showAdvanced={settings.showAdvanced}
                    onFocusOp={setFocusedOpId}
                    onChangeThreshold={(chars) => updateSettings({ bulkThresholdChars: chars })}
                    onOpenFullReplay={
                      analysis.kind === 'document' && rawHistory
                        ? (ratio) =>
                            void openFullReplay({
                              history: rawHistory,
                              target: analysis.isDemo
                                ? undefined
                                : {
                                    kind: 'document',
                                    docId: analysis.docId,
                                    userPrefix:
                                      activeDocCandidate?.docId === analysis.docId ? activeDocCandidate.userPrefix : '',
                                  },
                              bulkThresholdChars: settings.bulkThresholdChars,
                              startRatio: ratio,
                              at: Date.now(),
                            })
                        : undefined
                    }
                  />
                )}

                {activeTab === 'sessions' && (
                  <SessionsAuthorsTab
                    analysis={analysis}
                    onExcludeAuthor={
                      analysis.isDemo
                        ? undefined
                        : (author) =>
                            updateSettings({
                              excludedAuthors: [
                                ...settings.excludedAuthors.filter((x) => x.id !== author.id),
                                author,
                              ],
                            })
                    }
                    onIncludeAuthor={(id) =>
                      updateSettings({ excludedAuthors: settings.excludedAuthors.filter((x) => x.id !== id) })
                    }
                  />
                )}
              </main>
            </>
          )}
        </>
      )}

      {showSettings && (
        <SettingsDrawer
          settings={settings}
          isEmbedded={isEmbeddedInDoc}
          onUpdate={updateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showHelp && <HelpModal version={getCurrentVersion()} onClose={() => setShowHelp(false)} />}
    </div>
  );
}
