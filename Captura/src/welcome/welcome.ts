// SPDX-License-Identifier: AGPL-3.0-or-later
/** Benvinguda en instal·lar: fixar la icona, la drecera de teclat i on queden les captures. */
import '../shared/base.css';
import './welcome.css';
import { icon } from '../shared/icons';
import { initLang, mountChrome } from '../shared/ui';
import { applyI18n, t } from '../i18n';

void init();

async function init(): Promise<void> {
  await initLang();
  applyI18n();
  mountChrome();
  document.title = `${t('welcome_title')} · Captura`;
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((e) => (e.outerHTML = icon(e.dataset.icon!, e.closest('.chip') ? 22 : 18)));
  const commands = await chrome.commands.getAll().catch(() => [] as chrome.commands.Command[]);
  const page = commands.find((c) => c.name === 'capture-page');
  const key = document.getElementById('key')!;
  // Sense drecera assignada (Chrome no l'ha pogut reservar): es mostra el teclat i l'enllaç per triar-ne una
  if (page?.shortcut) key.textContent = page.shortcut.split('+').join(' + ');
  else {
    key.hidden = true;
    document.getElementById('keyIcon')!.hidden = false;
  }
  document.getElementById('shortcuts')!.addEventListener('click', () => void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }));
  document.getElementById('library')!.addEventListener('click', () => void chrome.tabs.create({ url: chrome.runtime.getURL('library.html') }));
}
