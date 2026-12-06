// SPDX-License-Identifier: AGPL-3.0-or-later
/** «Les meves guies»: totes les guies desades en aquest ordinador. Cercar, obrir, esborrar i importar. */
import '../shared/base.css';
import './library.css';
import { cleanOrphanShots, deleteGuide, listGuides, newId, putGuide, putShot } from '../shared/db';
import { makeThumb, thumbKeyOf } from '../core/thumb';
import { icon } from '../shared/icons';
import type { Guide } from '../shared/types';
import { escapeHtml, initLang, mountChrome, toast } from '../shared/ui';
import { mountHelp } from '../shared/help';
import { applyI18n, formatDate, t, tn } from '../i18n';
import { parseGuideFile } from '../core/export';
import { stepCount } from '../core/guideStyle';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
let guides: Guide[] = [];
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

void init();

async function init(): Promise<void> {
  await initLang();
  applyI18n();
  mountChrome();
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((e) => (e.outerHTML = icon(e.dataset.icon!, e.closest('.empty-ico') ? 34 : 18)));
  mountHelp();
  $('search').addEventListener('input', render);
  $('import').addEventListener('click', () => $('importFile').click());
  $('importFile').addEventListener('change', () => void importFile());
  await load();
  void tidy();
}

/**
 * Neteja discreta de la base de dades: esborra les captures que ja no fa servir cap guia.
 * No es fa mentre s'enregistra ni si hi ha algun editor obert (el seu «Desfés» encara les podria necessitar).
 */
async function tidy(): Promise<void> {
  try {
    if (guides.some((g) => g.recording)) return;
    const editors = chrome.extension?.getViews?.({ type: 'tab' }).filter((v) => v.location.pathname.includes('editor')) ?? [];
    if (editors.length) return;
    await cleanOrphanShots();
  } catch (err) {
    console.warn('Pas a pas: neteja', err);
  }
}

async function load(): Promise<void> {
  guides = await listGuides();
  render();
}

function render(): void {
  const q = fold(($('search') as HTMLInputElement).value.trim());
  const list = q ? guides.filter((g) => fold(`${g.title} ${g.intro} ${g.startUrl ?? ''}`).includes(q)) : guides;
  const grid = $('grid');
  grid.innerHTML = '';
  $('empty').hidden = guides.length > 0;
  $('noResults').hidden = !(guides.length > 0 && list.length === 0);
  for (const g of list) {
    const card = document.createElement('article');
    card.className = 'card';
    const thumb = g.thumb ? URL.createObjectURL(g.thumb) : '';
    card.innerHTML = `<button class="open" type="button">
        <span class="th"${thumb ? ` style="background-image:url('${thumb}')"` : ''}>${thumb ? '' : icon('steps', 40)}</span>
        <span class="tx"><strong>${escapeHtml(g.title || t('lib_untitled'))}</strong><small>${escapeHtml(tn('ed_steps', stepCount(g)))} · ${escapeHtml(formatDate(new Date(g.updatedAt)))}</small>${g.recording ? `<span class="badge">${escapeHtml(t('lib_recording'))}</span>` : ''}</span>
      </button>
      <button class="del" type="button" title="${escapeHtml(t('lib_delete'))}" aria-label="${escapeHtml(t('lib_delete'))}">${icon('trash', 17)}</button>`;
    card.querySelector('.open')!.addEventListener('click', () => (location.href = chrome.runtime.getURL(`editor.html#${g.id}`)));
    card.querySelector('.del')!.addEventListener('click', async () => {
      if (!(await confirmBox(t('lib_deleteAsk', { title: g.title || t('lib_untitled') })))) return;
      await deleteGuide(g.id);
      toast(t('lib_deleted'));
      await load();
    });
    grid.appendChild(card);
  }
}

async function importFile(): Promise<void> {
  const input = $('importFile') as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  const data = parseGuideFile(await file.text());
  if (!data) {
    toast(t('lib_importError'), 'error');
    return;
  }
  // Identificadors nous: es pot importar la mateixa guia més d'una vegada sense trepitjar res
  const map = new Map<string, string>();
  for (const [oldId, url] of Object.entries(data.shots)) {
    const id = `shot-${newId()}-${map.size}`;
    await putShot(id, await (await fetch(url)).blob());
    map.set(oldId, id);
  }
  const guide: Guide = {
    ...data.guide,
    id: newId(),
    recording: false,
    updatedAt: Date.now(),
    steps: data.guide.steps.map((s) => ({ ...s, shot: s.shot ? map.get(s.shot) : undefined })),
  };
  guide.thumb = await makeThumb(guide).catch(() => undefined);
  guide.thumbKey = thumbKeyOf(guide);
  await putGuide(guide);
  toast(t('lib_importDone'));
  location.href = chrome.runtime.getURL(`editor.html#${guide.id}`);
}

function confirmBox(text: string): Promise<boolean> {
  const dlg = $('confirmDlg') as HTMLDialogElement;
  $('confirmText').textContent = text;
  return new Promise((resolve) => {
    const done = (v: boolean) => {
      dlg.close();
      resolve(v);
    };
    $('confirmYes').onclick = () => done(true);
    $('confirmNo').onclick = () => done(false);
    dlg.oncancel = () => done(false);
    dlg.showModal();
  });
}
