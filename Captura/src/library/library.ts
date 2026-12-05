// SPDX-License-Identifier: AGPL-3.0-or-later
/** Llista de captures desades en aquest ordinador: obrir, esborrar i unir-ne diverses en un PDF. */
import '../shared/base.css';
import './library.css';
import { Composition } from '../core/compose';
import { download, exportPdf, fileName, type Prepared } from '../core/exporter';
import { deleteCapture, getCapture, getEdits, getShot, listCaptures, putCapture } from '../shared/db';
import { icon } from '../shared/icons';
import { loadSettings } from '../shared/settings';
import type { CaptureMeta, EditState } from '../shared/types';
import { escapeHtml, initLang, mountChrome, toast } from '../shared/ui';
import { applyI18n, formatDate, formatNumber, t, tn } from '../i18n';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
let list: CaptureMeta[] = [];
let query = '';
const selected: string[] = [];

void init();

async function init(): Promise<void> {
  await initLang();
  applyI18n();
  mountChrome();
  document.title = `${t('lib_title')} · Captura`;
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((e) => (e.outerHTML = icon(e.dataset.icon!, 18)));
  $('merge').addEventListener('click', () => void merge());
  $('delSel').addEventListener('click', () => void removeSelected());
  $('search').addEventListener('input', (e) => {
    query = (e.target as HTMLInputElement).value;
    render();
  });
  const pick = $('pickSel') as HTMLSelectElement;
  pick.addEventListener('change', () => {
    pickBy(pick.value);
    pick.value = '';
  });
  await refresh();
}

async function refresh(): Promise<void> {
  list = await listCaptures();
  for (let i = selected.length - 1; i >= 0; i--) if (!list.some((m) => m.id === selected[i])) selected.splice(i, 1);
  render();
}

/** Text sense accents ni majúscules, per cercar «revolucio» i trobar «Revolució». */
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function visible(): CaptureMeta[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list.filter((m) => {
    const hay = fold(`${m.title} ${m.url}`);
    return words.every((w) => hay.includes(w));
  });
}

/** Selecció ràpida: totes les que es veuen, les antigues o cap. */
function pickBy(kind: string): void {
  const day = 24 * 3600 * 1000;
  const age = kind === 'week' ? 7 * day : kind === 'month' ? 30 * day : -1;
  if (kind === 'none') selected.length = 0;
  for (const m of visible()) {
    const take = kind === 'all' || (age > 0 && Date.now() - m.createdAt > age);
    if (take && !selected.includes(m.id)) selected.push(m.id);
  }
  render();
}

function render(): void {
  const grid = $('grid');
  grid.innerHTML = '';
  const shown = visible();
  $('empty').hidden = list.length > 0;
  $('noResults').hidden = !list.length || shown.length > 0;
  ($('pickSel') as HTMLSelectElement).disabled = !list.length;
  $('count').textContent = list.length ? (shown.length < list.length ? `${formatNumber(shown.length)} / ${tn('lib_count', list.length)}` : tn('lib_count', list.length)) : '';
  for (const m of shown) {
    const card = document.createElement('article');
    card.className = 'card';
    const order = selected.indexOf(m.id);
    card.classList.toggle('on', order >= 0);
    card.innerHTML = `
      <button class="thumb" type="button" title="${escapeHtml(t('lib_open'))}">${m.thumb ? `<img src="${m.thumb}" alt="" />` : ''}</button>
      <label class="pick" title="${escapeHtml(t('lib_select'))}"><input type="checkbox" ${order >= 0 ? 'checked' : ''} aria-label="${escapeHtml(t('lib_select'))}" />${order >= 0 ? `<span class="order">${order + 1}</span>` : ''}</label>
      <div class="meta">
        <strong title="${escapeHtml(m.title)}">${escapeHtml(m.title)}</strong>
        <small>${escapeHtml(formatDate(new Date(m.createdAt), true))} · ${formatNumber(m.width)} × ${formatNumber(m.height)} px</small>
        <small class="host">${escapeHtml(hostOf(m.url))}</small>
      </div>
      <div class="actions">
        <button class="btn ghost icon-only ren" type="button" title="${escapeHtml(t('lib_rename'))}" aria-label="${escapeHtml(t('lib_rename'))}">${icon('edit', 17)}</button>
        <button class="btn ghost icon-only del" type="button" title="${escapeHtml(t('lib_delete'))}" aria-label="${escapeHtml(t('lib_delete'))}">${icon('trash', 17)}</button>
      </div>`;
    card.querySelector('.thumb')!.addEventListener('click', () => open(m.id));
    card.querySelector('input')!.addEventListener('change', (e) => {
      const on = (e.target as HTMLInputElement).checked;
      const i = selected.indexOf(m.id);
      if (on && i < 0) selected.push(m.id);
      if (!on && i >= 0) selected.splice(i, 1);
      render();
    });
    card.querySelector('.ren')!.addEventListener('click', () => rename(card, m));
    card.querySelector('.del')!.addEventListener('click', async () => {
      await deleteCapture(m.id);
      await refresh();
    });
    grid.appendChild(card);
  }
  ($('merge') as HTMLButtonElement).disabled = selected.length < 1;
  ($('delSel') as HTMLButtonElement).disabled = selected.length < 1;
  $('merge').querySelector('span:last-child')!.textContent = selected.length > 1 ? t('lib_mergeN', { n: selected.length }) : t('lib_merge');
}

/** El títol es pot canviar allà mateix: Retorn desa, Esc ho deixa com estava. */
function rename(card: HTMLElement, m: CaptureMeta): void {
  const strong = card.querySelector('.meta strong') as HTMLElement;
  const input = document.createElement('input');
  input.className = 'rename';
  input.value = m.title;
  input.setAttribute('aria-label', t('lib_rename'));
  strong.replaceWith(input);
  input.focus();
  input.select();
  let done = false;
  const finish = async (save: boolean) => {
    if (done) return;
    done = true;
    const title = input.value.trim();
    if (save && title && title !== m.title) {
      m.title = title;
      const full = await getCapture(m.id);
      if (full) await putCapture({ ...full, title });
    }
    render();
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') void finish(true);
    else if (e.key === 'Escape') void finish(false);
  });
  input.addEventListener('blur', () => void finish(true));
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function open(id: string): void {
  void chrome.tabs.create({ url: chrome.runtime.getURL(`editor.html#${id}`) });
}

async function removeSelected(): Promise<void> {
  if (!selected.length) return;
  if (!confirm(tn('lib_confirmDelete', selected.length))) return;
  for (const id of [...selected]) await deleteCapture(id);
  selected.length = 0;
  await refresh();
}

async function merge(): Promise<void> {
  if (!selected.length) return;
  const btn = $('merge') as HTMLButtonElement;
  btn.disabled = true;
  try {
    const settings = await loadSettings();
    const items: Prepared[] = [];
    for (const [i, id] of selected.entries()) {
      toast(t('lib_preparing', { n: i + 1, total: selected.length }), 'info', 0);
      const meta = await getCapture(id);
      if (!meta) continue;
      const comp = await Composition.load(meta, (idx) => getShot(id, idx));
      const edits: EditState = Object.assign({ crop: null, annotations: [], redactions: [], manualBreaks: null }, await getEdits(id));
      for (const r of edits.redactions) comp.redact(r);
      items.push({ meta, comp, edits });
    }
    const first = items[0]?.meta;
    const title = items.length > 1 ? t('lib_mergedTitle') : first?.title ?? 'Captura';
    const blob = await exportPdf(items, settings.pdf, {
      date: formatDate(new Date(), true),
      page: (n, total) => t('pdf_pageOf', { n, total }),
    }, title, (n, total) => toast(t('working_pdfPage', { n, total }), 'info', 0));
    download(blob, fileName(title, 'pdf'));
    toast(t('done_pdf'));
  } catch (err) {
    console.error(err);
    toast(t('error_generic'), 'error');
  } finally {
    btn.disabled = false;
  }
}
