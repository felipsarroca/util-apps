// SPDX-License-Identifier: AGPL-3.0-or-later
/** Finestra emergent: començar a enregistrar, controlar l'enregistrament, guies recents i opcions. */
import '../shared/base.css';
import './popup.css';
import { listGuides } from '../shared/db';
import { stepCount } from '../core/guideStyle';
import { icon } from '../shared/icons';
import { loadSettings, saveSettings } from '../shared/settings';
import type { Recording, Settings } from '../shared/types';
import { FEEDBACK_URL, escapeHtml, initLang, mountChrome } from '../shared/ui';
import { mountHelp } from '../shared/help';
import { LANGUAGES, applyI18n, formatDate, t, tn, type MsgKey } from '../i18n';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
let tabId = -1;
let settings: Settings;
let rec: Recording | null = null;
let tick = 0;

void init();

async function init(): Promise<void> {
  await initLang();
  applyI18n();
  mountChrome();
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((e) => (e.outerHTML = icon(e.dataset.icon!, e.closest('.msg-ico') ? 26 : 18)));
  mountHelp();
  settings = await loadSettings();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabId = tab?.id ?? -1;

  $('start').addEventListener('click', () => void start());
  $('grant').addEventListener('click', () => void grant());
  $('permBack').addEventListener('click', () => show('idle'));
  $('errorOk').addEventListener('click', () => show('idle'));
  $('gear').addEventListener('click', () => show($('settings').hidden ? 'settings' : rec ? 'recording' : 'idle'));
  $('settingsBack').addEventListener('click', () => show(rec ? 'recording' : 'idle'));
  $('library').addEventListener('click', () => openPage('library.html'));
  $('all').addEventListener('click', () => openPage('library.html'));
  $('shortcuts').addEventListener('click', () => void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }).then(() => window.close()));
  ($('feedback') as HTMLAnchorElement).href = FEEDBACK_URL;
  $('pause').addEventListener('click', () => void send(rec?.pausedAt ? 'pap:resume' : 'pap:pause').then(refresh));
  $('capture').addEventListener('click', () => void capture());
  $('finish').addEventListener('click', () => void send('pap:finish').then(() => window.close()));
  $('discard').addEventListener('click', () => ($('discardAsk').hidden = false));
  $('discardNo').addEventListener('click', () => ($('discardAsk').hidden = true));
  $('discardYes').addEventListener('click', () => void send('pap:discard').then(() => window.close()));
  bindSettings();

  const commands = await chrome.commands.getAll().catch(() => [] as chrome.commands.Command[]);
  const key = commands.find((c) => c.name === 'toggle-recording')?.shortcut ?? '';
  $('kbd').textContent = key;
  $('kbdWrap').hidden = !key;

  await refresh();
  void renderRecent();
}

type View = 'idle' | 'recording' | 'permission' | 'error' | 'settings';
function show(view: View): void {
  for (const v of ['idle', 'recording', 'permission', 'error', 'settings'] as View[]) $(v).hidden = v !== view;
}

function send<T = unknown>(type: string, extra: Record<string, unknown> = {}): Promise<T> {
  return chrome.runtime.sendMessage({ type, ...extra }) as Promise<T>;
}

function openPage(page: string): void {
  void chrome.tabs.create({ url: chrome.runtime.getURL(page) }).then(() => window.close());
}

async function refresh(): Promise<void> {
  const st = await send<{ recording: boolean } & Partial<Recording>>('pap:status').catch(() => ({ recording: false }));
  rec = st.recording ? (st as Recording) : null;
  window.clearInterval(tick);
  if (!rec) {
    if ($('settings').hidden) show('idle');
    return;
  }
  if ($('settings').hidden) show('recording');
  renderRec();
  tick = window.setInterval(() => void refresh(), 1000);
}

function renderRec(): void {
  if (!rec) return;
  const paused = rec.pausedAt > 0;
  $('recDot').className = `rec-dot ${paused ? 'paused' : 'live'}`;
  $('recState').textContent = t(paused ? 'pop_paused' : 'pop_recording');
  const now = paused ? rec.pausedAt : Date.now();
  const s = Math.max(0, Math.floor((now - rec.startedAt - rec.pausedMs) / 1000));
  $('recTime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  $('recCount').textContent = String(rec.steps);
  $('recCountLabel').textContent = tn('ed_steps', rec.steps).replace(/^[\d.,\s]+/, '');
  const pause = $('pause');
  pause.innerHTML = icon(paused ? 'play' : 'pause', 18) + `<span>${escapeHtml(t(paused ? 'pop_resume' : 'pop_pause'))}</span>`;
  ($('capture') as HTMLButtonElement).disabled = paused;
}

async function capture(): Promise<void> {
  // La finestra emergent es tanca perquè no surti a la captura
  await send('pap:capture');
  await refresh();
}

const ERRORS: Record<string, MsgKey> = { restricted: 'err_restricted', busy: 'err_busy' };

async function start(): Promise<void> {
  if (tabId < 0) return;
  const res = await send<{ ok: boolean; error?: string }>('pap:start', { tabId }).catch(() => ({ ok: false, error: 'generic' }));
  if (res.ok) {
    window.close();
    return;
  }
  if (res.error === 'permission') {
    show('permission');
    return;
  }
  $('errorText').textContent = t(ERRORS[res.error ?? ''] ?? 'err_generic');
  show('error');
}

async function grant(): Promise<void> {
  // Si Chrome tanca la finestra en demanar el permís, el Service Worker comença igualment l'enregistrament
  await chrome.storage.session.set({ pendingStart: { tabId, at: Date.now() } }).catch(() => undefined);
  const ok = await chrome.permissions.request({ origins: ['<all_urls>'] }).catch(() => false);
  if (!ok) {
    await chrome.storage.session.remove('pendingStart').catch(() => undefined);
    $('errorText').textContent = t('perm_denied');
    show('error');
    return;
  }
  // El Service Worker ja l'ha començat (permissions.onAdded); si no, es comença des d'aquí
  await new Promise((r) => setTimeout(r, 300));
  const st = await send<{ recording: boolean }>('pap:status');
  if (!st.recording) await start();
  else window.close();
}

async function renderRecent(): Promise<void> {
  const list = (await listGuides().catch(() => [])).filter((g) => !g.recording).slice(0, 3);
  const box = $('recentList');
  box.innerHTML = '';
  for (const g of list) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'recent-item';
    const thumb = g.thumb ? URL.createObjectURL(g.thumb) : '';
    b.innerHTML = `<span class="th"${thumb ? ` style="background-image:url('${thumb}')"` : ''}></span><span class="tt"><strong>${escapeHtml(g.title || t('lib_untitled'))}</strong><small>${escapeHtml(tn('ed_steps', stepCount(g)))} · ${escapeHtml(formatDate(new Date(g.updatedAt)))}</small></span>`;
    b.addEventListener('click', () => openPage(`editor.html#${g.id}`));
    box.appendChild(b);
  }
  $('recent').hidden = list.length === 0;
}

function bindSettings(): void {
  const lang = $('lang') as HTMLSelectElement;
  lang.innerHTML = `<option value="auto">${escapeHtml(t('settings_langAuto'))}</option>` + LANGUAGES.map((l) => `<option value="${l.code}" lang="${l.code}">${escapeHtml(l.name)}</option>`).join('');
  lang.value = settings.lang || 'auto';
  lang.addEventListener('change', async () => {
    await saveSettings({ lang: lang.value });
    location.reload();
  });
  const gl = $('guideLang') as HTMLSelectElement;
  gl.innerHTML = `<option value="ui">${escapeHtml(t('settings_guideLangUi'))}</option>` + LANGUAGES.map((l) => `<option value="${l.code}" lang="${l.code}">${escapeHtml(l.name)}</option>`).join('');
  gl.value = settings.guideLang || 'ui';
  gl.addEventListener('change', () => void saveSettings({ guideLang: gl.value }));
  const typing = $('typing') as HTMLInputElement;
  typing.checked = settings.recordTyping;
  typing.addEventListener('change', () => void saveSettings({ recordTyping: typing.checked }));
  const author = $('author') as HTMLInputElement;
  author.value = settings.author;
  author.addEventListener('input', () => void saveSettings({ author: author.value.trim() }));
  const seg = $('imageSeg');
  const sync = () => seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === settings.imageMode)));
  seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
    b.addEventListener('click', async () => {
      settings = await saveSettings({ imageMode: b.dataset.v as Settings['imageMode'] });
      sync();
    }),
  );
  sync();
}
