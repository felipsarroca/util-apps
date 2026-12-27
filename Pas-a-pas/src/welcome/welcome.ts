// SPDX-License-Identifier: AGPL-3.0-or-later
/** Benvinguda: s'obre en instal·lar l'extensió. Explica com funciona i demana el permís per fer les captures. */
import '../shared/base.css';
import './welcome.css';
import { icon } from '../shared/icons';
import { VIDEO_URL, initLang, mountChrome } from '../shared/ui';
import { mountHelp } from '../shared/help';
import { applyI18n } from '../i18n';

const $ = (id: string) => document.getElementById(id)!;

void init();

async function init(): Promise<void> {
  await initLang();
  applyI18n();
  mountChrome();
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((e) => (e.outerHTML = icon(e.dataset.icon!, e.closest('.chip, .perm-ico') ? 26 : 20)));
  mountHelp();
  ($('video') as HTMLAnchorElement).href = VIDEO_URL;
  $('library').addEventListener('click', () => (location.href = chrome.runtime.getURL('library.html')));
  $('grant').addEventListener('click', async () => {
    await chrome.permissions.request({ origins: ['<all_urls>'] }).catch(() => false);
    await sync();
  });
  await sync();
}

async function sync(): Promise<void> {
  const ok = await chrome.permissions.contains({ origins: ['<all_urls>'] }).catch(() => false);
  $('perm').hidden = ok;
  $('permOk').hidden = !ok;
}
