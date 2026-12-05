// SPDX-License-Identifier: AGPL-3.0-or-later
/** Finestra emergent: tria del mode de captura, progrés, opcions i captures recents. */
import '../shared/base.css';
import './popup.css';
import { listCaptures } from '../shared/db';
import { icon } from '../shared/icons';
import { loadSettings, saveSettings } from '../shared/settings';
import type { CaptureMode, CapturaProgress, Settings } from '../shared/types';
import { escapeHtml, initLang, mountChrome } from '../shared/ui';
import { LANGUAGES, applyI18n, formatDate, t, type MsgKey } from '../i18n';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
let tabId = -1;
let settings: Settings;

void init();

async function init(): Promise<void> {
  await initLang();
  applyI18n();
  mountChrome();
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((e) => (e.outerHTML = icon(e.dataset.icon!, e.closest('.mi') ? 22 : 18)));
  settings = await loadSettings();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabId = tab?.id ?? -1;

  document.querySelectorAll<HTMLButtonElement>('.mode').forEach((b) => b.addEventListener('click', () => void start(b.dataset.mode as CaptureMode | 'document')));
  $('cancel').addEventListener('click', () => void chrome.runtime.sendMessage({ type: 'captura:cancel', tabId }).then(() => show('modes')));
  $('errorOk').addEventListener('click', () => show('modes'));
  $('gear').addEventListener('click', () => show('settings'));
  $('settingsBack').addEventListener('click', () => show('modes'));
  $('all').addEventListener('click', () => void chrome.tabs.create({ url: chrome.runtime.getURL('library.html') }).then(() => window.close()));
  $('shortcuts').addEventListener('click', () => void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }).then(() => window.close()));
  bindSettings();
  bindTimer();

  chrome.runtime.onMessage.addListener((msg: CapturaProgress) => {
    if (msg?.type === 'captura:progress' && msg.tabId === tabId) onProgress(msg);
  });

  const commands = await chrome.commands.getAll().catch(() => [] as chrome.commands.Command[]);
  const page = commands.find((c) => c.name === 'capture-page');
  $('kbdPage').textContent = page?.shortcut || '';
  $('kbdPage').hidden = !page?.shortcut;

  const status = (await chrome.runtime.sendMessage({ type: 'captura:status', tabId }).catch(() => null)) as { busy?: boolean } | null;
  if (status?.busy) {
    show('progress');
    setProgress(t('progress_waiting'), null);
  }
  void renderRecent();
}

type View = 'modes' | 'progress' | 'error' | 'settings';
function show(view: View): void {
  $('modes').hidden = view !== 'modes';
  $('progress').hidden = view !== 'progress';
  $('error').hidden = view !== 'error';
  $('settings').hidden = view !== 'settings';
  $('recent').hidden = view !== 'modes' || !$('thumbs').childElementCount;
}

function setProgress(title: string, fraction: number | null, detail = ''): void {
  $('progressTitle').textContent = title;
  $('progressDetail').textContent = detail;
  const bar = $('progressBar');
  bar.parentElement!.hidden = fraction === null;
  bar.style.width = `${Math.round((fraction ?? 0) * 100)}%`;
}

const ERRORS: Record<string, MsgKey> = {
  restricted: 'err_restricted',
  busy: 'err_busy',
  'tab-hidden': 'err_tabHidden',
  'tab-closed': 'err_tabHidden',
  navigated: 'err_navigated',
  extract: 'err_extract',
  permission: 'err_permission',
  empty: 'err_empty',
};

function showError(code?: string): void {
  $('errorText').textContent = t(ERRORS[code ?? ''] ?? 'err_generic');
  show('error');
}

function onProgress(p: CapturaProgress): void {
  switch (p.phase) {
    case 'preparing':
      show('progress');
      setProgress(t('progress_preparing'), null);
      break;
    case 'loading':
      show('progress');
      setProgress(t('progress_loading'), null, t('progress_escape'));
      break;
    case 'capturing':
      show('progress');
      setProgress(t('progress_capturing'), p.total ? (p.done ?? 0) / p.total : null, t('progress_escape'));
      break;
    case 'saving':
      setProgress(t('progress_saving'), 1);
      break;
    case 'done':
      window.close();
      break;
    case 'cancelled':
      show('modes');
      break;
    case 'error':
      showError(p.error);
      break;
  }
}

async function start(mode: CaptureMode | 'document'): Promise<void> {
  if (tabId < 0) return;
  show('progress');
  if (mode === 'document') {
    setProgress(t('progress_document'), null);
    const res = (await chrome.runtime.sendMessage({ type: 'captura:document', tabId })) as { ok: boolean; error?: string };
    if (res?.ok) window.close();
    else showError(res?.error === 'restricted' ? 'restricted' : 'extract');
    return;
  }
  setProgress(t('progress_preparing'), null);
  // Amb compte enrere, la finestra s'aparta de seguida perquè es pugui fer servir la pàgina
  const delayed = settings.delay > 0;
  const sent = chrome.runtime.sendMessage({ type: 'captura:begin', tabId, mode }) as Promise<{ ok: boolean; error?: string }>;
  if (delayed && mode === 'visible') {
    window.setTimeout(() => window.close(), 150);
    return;
  }
  const res = await sent;
  if (!res?.ok) {
    showError(res?.error);
    return;
  }
  // En els modes on cal triar alguna cosa a la pàgina, la finestra emergent s'aparta.
  if (delayed || mode === 'panel' || mode === 'region' || mode === 'tidy') window.close();
}

async function renderRecent(): Promise<void> {
  const list = (await listCaptures().catch(() => [])).slice(0, 3);
  const box = $('thumbs');
  box.innerHTML = '';
  for (const m of list) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'thumb';
    b.title = `${m.title}\n${formatDate(new Date(m.createdAt), true)}`;
    b.innerHTML = m.thumb ? `<img src="${m.thumb}" alt="" />` : `<span>${escapeHtml(m.title.slice(0, 20))}</span>`;
    b.addEventListener('click', () => void chrome.tabs.create({ url: chrome.runtime.getURL(`editor.html#${m.id}`) }).then(() => window.close()));
    box.appendChild(b);
  }
  $('recent').hidden = list.length === 0 || $('modes').hidden;
}

function bindTimer(): void {
  const seg = $('delaySeg');
  const sync = () => {
    seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.delay) === settings.delay)));
    seg.parentElement!.classList.toggle('on', settings.delay > 0);
  };
  seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
    b.addEventListener('click', async () => {
      settings = await saveSettings({ delay: Number(b.dataset.delay) });
      sync();
    }),
  );
  sync();
}

function bindSettings(): void {
  const lang = $('lang') as HTMLSelectElement;
  lang.innerHTML = `<option value="auto">${escapeHtml(t('settings_langAuto'))}</option>` + LANGUAGES.map((l) => `<option value="${l.code}" lang="${l.code}">${escapeHtml(l.name)}</option>`).join('');
  lang.value = settings.lang || 'auto';
  lang.addEventListener('change', async () => {
    await saveSettings({ lang: lang.value });
    location.reload();
  });
  const checks: Array<[string, keyof Settings]> = [
    ['preload', 'preload'],
    ['hideFixed', 'hideFixed'],
    ['keepHistory', 'keepHistory'],
  ];
  for (const [id, key] of checks) {
    const input = $(id) as HTMLInputElement;
    input.checked = !!settings[key];
    input.addEventListener('change', async () => {
      settings = await saveSettings({ [key]: input.checked } as Partial<Settings>);
    });
  }
}
