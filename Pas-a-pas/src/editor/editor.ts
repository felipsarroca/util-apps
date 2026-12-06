// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Editor de guies: el document es veu tal com quedarà i tot s'edita al seu lloc.
 *  - Títol, introducció i instrucció de cada pas (la instrucció automàtica es pot reescriure o recuperar).
 *  - Consells i avisos, ordre dels passos (arrossegant o amb les fletxes), passos de text i imatges pròpies.
 *  - Imatges: apropades o senceres, enquadrar, amagar dades i moure la marca.
 *  - Presentació a pantalla completa i exportació (PDF, Word, web, Markdown, copiar i fitxer editable).
 * Es desa automàticament a l'ordinador.
 */
import '../shared/base.css';
import './editor.css';
import { deleteGuide, getGuide, getShot, newId, putGuide, putShot } from '../shared/db';
import { icon } from '../shared/icons';
import { COLORS, loadSettings, saveSettings } from '../shared/settings';
import type { ExportFormat, Guide, GuideStyle, Step } from '../shared/types';
import { escapeHtml, initLang, mountChrome, onBeforeLangReload } from '../shared/ui';
import { mountHelp } from '../shared/help';
import { LANGUAGES, applyI18n, t, type MsgKey } from '../i18n';
import { docText } from '../core/docText';
import { FEET_MASK, HOME_LINK, HOME_SHORT, coverArt, footMark, hostsOf, isSection, kidsColor, kindIcon, numbering, stepCount, styleOf } from '../core/guideStyle';
import { autoText, moreOf, stepText } from '../core/describe';
import { canvasToBlob, renderStep } from '../core/render';
import { buildClipboard, buildDocx, buildGuideFile, buildHtml, buildMarkdownZip, buildPdf, fileName, prepareImages } from '../core/export';
import { openImageEditor, type Tool } from './imageEditor';
import { makeThumb, thumbKeyOf } from '../core/thumb';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

let guide: Guide;
let history: string[] = [];
let hpos = -1;
let saveTimer = 0;
let commitTimer = 0;
let currentStep = '';
let dragId = '';
const rendered = new Map<string, { key: string; url: string }>();

void init();

async function init(): Promise<void> {
  await initLang();
  applyI18n();
  mountChrome();
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((e) => (e.outerHTML = icon(e.dataset.icon!, e.closest('.pr-nav') ? 28 : 18)));
  mountHelp();
  const id = decodeURIComponent(location.hash.slice(1));
  const g = id ? await getGuide(id) : undefined;
  if (!g) {
    $('loading').textContent = t('ed_missing');
    return;
  }
  guide = g;
  document.documentElement.style.setProperty('--feet', FEET_MASK);
  onBeforeLangReload(saveNow);
  $('titleBox').dataset.ph = t('ed_titlePh');
  $('intro').dataset.ph = t('ed_introPh');
  $('titleBox').textContent = guide.title;
  $('intro').textContent = guide.intro;
  bindTop();
  bindLook();
  bindExport();
  bindPresenter();
  bindKeys();
  applyLook();
  renderSteps();
  $('loading').hidden = true;
  $('sheet').hidden = false;
  history = [snapshot()];
  hpos = 0;
  setStatus(t('ed_saved'));
  if (!guide.title) $('titleBox').focus();
}

// ─── Estat, desament i desfer ───────────────────────────────────────────────────────────

function snapshot(): string {
  const { thumb: _t, thumbKey: _k, ...rest } = guide;
  return JSON.stringify(rest);
}

function restore(snap: string): void {
  const { thumb, thumbKey } = guide;
  guide = { ...(JSON.parse(snap) as Guide), thumb, thumbKey };
  $('titleBox').textContent = guide.title;
  $('intro').textContent = guide.intro;
  applyLook();
  renderSteps();
  scheduleSave();
}

/** Desa un punt de la història (per desfer) i programa el desament. */
function commit(): void {
  window.clearTimeout(commitTimer);
  const snap = snapshot();
  if (history[hpos] !== snap) {
    history = history.slice(0, hpos + 1);
    history.push(snap);
    if (history.length > 80) history.shift();
    hpos = history.length - 1;
  }
  syncUndo();
  scheduleSave();
}

/** Per als canvis de text: el punt de la història es crea quan s'acaba d'escriure. */
function softCommit(): void {
  scheduleSave();
  window.clearTimeout(commitTimer);
  commitTimer = window.setTimeout(commit, 700);
}

function undo(): void {
  commit();
  if (hpos <= 0) return;
  hpos--;
  restore(history[hpos]);
  syncUndo();
}

function redo(): void {
  if (hpos >= history.length - 1) return;
  hpos++;
  restore(history[hpos]);
  syncUndo();
}

function syncUndo(): void {
  ($('undo') as HTMLButtonElement).disabled = hpos <= 0;
  ($('redo') as HTMLButtonElement).disabled = hpos >= history.length - 1;
}

function scheduleSave(): void {
  setStatus(t('ed_saving'));
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => void saveNow(), 400);
}

async function saveNow(): Promise<void> {
  window.clearTimeout(saveTimer);
  guide.updatedAt = Date.now();
  // Miniatura de la biblioteca: es torna a fer si ha canviat la primera imatge o els seus retocs
  const key = thumbKeyOf(guide);
  if (key !== (guide.thumbKey ?? '')) {
    guide.thumb = await makeThumb(guide).catch(() => guide.thumb);
    guide.thumbKey = key;
  }
  await putGuide(guide);
  setStatus(t('ed_saved'));
  renderMeta();
}

function setStatus(s: string): void {
  $('status').textContent = s;
}

// ─── Barra superior i aparença ─────────────────────────────────────────────────────────

function bindTop(): void {
  const title = $('titleBox');
  title.addEventListener('input', () => {
    guide.title = title.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    document.title = `${guide.title || t('ed_titlePh')} · Pas a pas`;
    softCommit();
  });
  title.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('intro').focus();
    }
  });
  const intro = $('intro');
  intro.addEventListener('input', () => {
    guide.intro = intro.innerText.trim();
    softCommit();
  });
  document.title = `${guide.title || t('ed_titlePh')} · Pas a pas`;
  $('undo').addEventListener('click', undo);
  $('redo').addEventListener('click', redo);
  const gl = $('guideLang') as HTMLSelectElement;
  gl.innerHTML = LANGUAGES.map((l) => `<option value="${l.code}" lang="${l.code}">${l.name}</option>`).join('');
  gl.value = guide.lang;
  gl.addEventListener('change', () => {
    guide.lang = gl.value;
    // Les instruccions automàtiques canvien d'idioma; les escrites a mà es mantenen
    document.querySelectorAll<HTMLElement>('.step').forEach((li) => {
      const step = guide.steps.find((s) => s.id === li.dataset.id);
      const el = li.querySelector<HTMLElement>('.text');
      if (!step || !el) return;
      el.dataset.ph = autoText(step, guide.lang) || t('ed_stepPh');
      if (!step.text) el.textContent = autoText(step, guide.lang);
    });
    renderMeta();
    commit();
  });
  $('addText').addEventListener('click', () => insertStep(guide.steps.length, textStep()));
  $('addSection').addEventListener('click', () => insertStep(guide.steps.length, sectionStep()));
  $('addImage').addEventListener('click', () => pickImage((blob, w, h) => insertStep(guide.steps.length, imageStep(blob, w, h))));
  document.addEventListener('paste', onPaste);
}

function applyLook(): void {
  const st = styleOf(guide);
  document.documentElement.style.setProperty('--guide', guide.color);
  const sheet = $('sheet');
  sheet.classList.remove('st-modern', 'st-sober', 'st-kids');
  sheet.classList.add(`st-${st}`);
  sheet.classList.toggle('cols-2', guide.columns === 2);
  $('colsSeg').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(guide.columns === 2 ? 2 : 1))));
  $('coverArt').innerHTML = coverArt(st, guide.color);
  $('finishIcon').innerHTML = icon(st === 'kids' ? 'star' : 'flag', 22);
  $('styleSeg').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === st)));
  ($('showMark') as HTMLInputElement).checked = guide.showMark;
  ($('author') as HTMLInputElement).value = guide.author;
  $('modeSeg').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === guide.imageMode)));
  $('swatches').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.c === guide.color)));
  ($('guideLang') as HTMLSelectElement).value = guide.lang;
  renderMeta();
}

function bindLook(): void {
  const panel = $('look');
  const btn = $('lookBtn');
  const toggle = (open: boolean) => {
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) {
      const r = btn.getBoundingClientRect();
      panel.style.right = `${Math.max(10, window.innerWidth - r.right)}px`;
    }
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggle(panel.hidden);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !panel.contains(e.target as Node) && !btn.contains(e.target as Node)) toggle(false);
  });
  $('swatches').innerHTML = COLORS.map((c) => `<button type="button" role="radio" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('');
  $('swatches').querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
    b.addEventListener('click', () => {
      guide.color = b.dataset.c!;
      void saveSettings({ color: guide.color });
      applyLook();
      refreshImages();
      commit();
    }),
  );
  $('styleSeg').querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
    b.addEventListener('click', () => {
      guide.style = b.dataset.v as GuideStyle;
      void saveSettings({ style: guide.style });
      applyLook();
      renderSteps();
      commit();
    }),
  );
  $('colsSeg').querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
    b.addEventListener('click', () => {
      guide.columns = b.dataset.v === '2' ? 2 : 1;
      applyLook();
      commit();
    }),
  );
  $('modeSeg').querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
    b.addEventListener('click', () => {
      guide.imageMode = b.dataset.v as Guide['imageMode'];
      void saveSettings({ imageMode: guide.imageMode });
      applyLook();
      refreshImages();
      renderSteps();
      commit();
    }),
  );
  ($('showMark') as HTMLInputElement).addEventListener('change', (e) => {
    guide.showMark = (e.target as HTMLInputElement).checked;
    void saveSettings({ showMark: guide.showMark });
    refreshImages();
    commit();
  });
  const author = $('author') as HTMLInputElement;
  author.addEventListener('input', () => {
    guide.author = author.value.trim();
    void saveSettings({ author: guide.author });
    softCommit();
  });
  $('deleteGuide').addEventListener('click', async () => {
    toggle(false);
    if (!(await confirmBox(t('ed_deleteGuideAsk')))) return;
    await deleteGuide(guide.id);
    location.href = chrome.runtime.getURL('library.html');
  });
}

/** Capçalera i cloenda de la guia, en l'idioma de la guia (com als documents exportats). */
function renderMeta(): void {
  const d = docText(guide.lang);
  const pills: Array<[string, string]> = [['steps', d.count(stepCount(guide))], ['calendar', d.date(new Date(guide.updatedAt || Date.now()))]];
  if (guide.author) pills.push(['user', guide.author]);
  $('meta').innerHTML = pills.map(([i, txt]) => `<span class="pill">${icon(i, 15)}<span>${escapeHtml(txt)}</span></span>`).join('');
  $('kicker').textContent = d.kicker;
  $('kickFoot').innerHTML = footMark(18);
  $('credit').innerHTML = `${footMark(16)}<span>${escapeHtml(d.madeWith)}</span><span aria-hidden="true">·</span><a href="${HOME_LINK}" target="_blank" rel="noopener noreferrer">${HOME_SHORT}</a>`;
  $('doneTitle').textContent = d.doneTitle;
  $('doneText').textContent = d.doneText;
  $('finish').hidden = !stepCount(guide);
}

// ─── Passos ─────────────────────────────────────────────────────────────────────────────

function renderSteps(): void {
  const list = $('steps');
  list.innerHTML = '';
  if (!guide.steps.length) {
    list.innerHTML = `<li class="empty">${t('ed_empty')}</li>`;
    renderMeta();
    return;
  }
  const nums = numbering(guide);
  const last = guide.steps.length - 1;
  guide.steps.forEach((step, i) => {
    if (i > 0) list.appendChild(inserter(i));
    const li = isSection(step) ? sectionItem(step, i) : stepItem(step, i, nums.get(step.id)!);
    // En dues columnes, els botons per inserir van a sota de cada pas i surten en passar-hi el ratolí
    if (i < last) li.appendChild(insButtons(i + 1, 'ins ins-after'));
    list.appendChild(li);
  });
  renderMeta();
  renderFoundAll();
}

function insButtons(index: number, cls = 'ins'): HTMLElement {
  const span = document.createElement('span');
  span.className = cls;
  span.innerHTML = `<button type="button" data-k="text">${icon('plus', 14)}<span>${t('ed_insert')}</span></button><button type="button" data-k="section">${icon('section', 14)}<span>${t('ed_insertSection')}</span></button>`;
  span.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => insertStep(index, b.dataset.k === 'section' ? sectionStep() : textStep())));
  return span;
}

function inserter(index: number): HTMLLIElement {
  const li = document.createElement('li');
  li.className = 'inserter';
  li.appendChild(insButtons(index));
  return li;
}

/** Avís a dalt de la guia quan diverses captures semblen tenir dades personals: es poden difuminar totes d'un cop. */
function renderFoundAll(): void {
  const bar = $('foundAll');
  const list = guide.steps.filter((s) => s.shot && s.found?.length);
  bar.hidden = list.length < 2;
  if (bar.hidden) return;
  bar.innerHTML = `${icon('shield', 18)}<span>${escapeHtml(t('ed_foundAll', { n: list.length }))}</span><button type="button" class="btn small primary" data-f="blur">${icon('hide', 15)}<span>${escapeHtml(t('ed_foundAllBlur'))}</span></button><button type="button" class="btn small ghost" data-f="no">${escapeHtml(t('ed_dismiss'))}</button>`;
  bar.querySelector('[data-f="blur"]')!.addEventListener('click', () => {
    list.forEach(blurFound);
    commit();
    renderSteps();
  });
  bar.querySelector('[data-f="no"]')!.addEventListener('click', () => {
    list.forEach((s) => delete s.found);
    commit();
    renderSteps();
  });
}

/** Difumina les dades personals trobades en una captura (com amb «Amaga informació»). */
function blurFound(step: Step): void {
  const found = step.found ?? [];
  const hides = [...(step.edits?.hides ?? [])];
  for (const r of found) if (!hides.some((h) => h.x === r.x && h.y === r.y && h.w === r.w && h.h === r.h)) hides.push(r);
  step.edits = { ...step.edits, hides };
  delete step.found;
}

function toolBtn(name: string, label: MsgKey, cls = ''): string {
  const txt = t(label);
  return `<button type="button" class="${cls}" data-act="${name}" title="${txt}" aria-label="${txt}">${icon(name === 'del' ? 'trash' : name === 'drag' ? 'grip' : name, 17)}</button>`;
}

/** Apartat: un subtítol que separa les parts d'una guia llarga. */
function sectionItem(step: Step, i: number): HTMLLIElement {
  const li = document.createElement('li');
  li.className = 'section';
  li.dataset.id = step.id;
  li.innerHTML = `
    <div class="sec-row">
      <div class="sec-text" contenteditable="plaintext-only" spellcheck="true" role="textbox" aria-label="${t('ed_section')}"></div>
      <div class="tools">
        <button type="button" class="handle" draggable="true" data-act="drag" title="${t('ed_drag')}" aria-label="${t('ed_drag')}">${icon('grip', 17)}</button>
        ${toolBtn('up', 'ed_moveUp')}${toolBtn('down', 'ed_moveDown')}${toolBtn('del', 'ed_delete', 'del')}
      </div>
    </div>`;
  const text = li.querySelector<HTMLElement>('.sec-text')!;
  text.dataset.ph = t('ed_sectionPh');
  text.textContent = step.text ?? '';
  text.addEventListener('input', () => {
    step.text = text.innerText.replace(/\s+/g, ' ').trim();
    softCommit();
  });
  text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      text.blur();
    }
  });
  li.querySelector<HTMLButtonElement>('[data-act="up"]')!.disabled = i === 0;
  li.querySelector<HTMLButtonElement>('[data-act="down"]')!.disabled = i === guide.steps.length - 1;
  li.querySelectorAll<HTMLButtonElement>('.tools [data-act]').forEach((b) => b.addEventListener('click', () => stepAction(step, b.dataset.act!)));
  li.addEventListener('focusin', () => (currentStep = step.id));
  bindDrag(li, step);
  return li;
}

function stepItem(step: Step, i: number, n: number): HTMLLIElement {
  const li = document.createElement('li');
  li.className = 'step';
  li.dataset.id = step.id;
  if (styleOf(guide) === 'kids') li.style.setProperty('--sc', kidsColor(guide.color, n));
  const auto = autoText(step, guide.lang);
  // Sense imatge, les eines van en fila al costat del text: en columna allargarien el pas amb un buit
  const tools = `<div class="tools">
        <button type="button" class="handle" draggable="true" data-act="drag" title="${t('ed_drag')}" aria-label="${t('ed_drag')}">${icon('grip', 17)}</button>
        ${toolBtn('up', 'ed_moveUp')}${toolBtn('down', 'ed_moveDown')}${toolBtn('tip', 'ed_addTip')}${toolBtn('warn', 'ed_addWarn')}<button type="button" data-act="more" title="${t('ed_more')}" aria-label="${t('ed_more')}" aria-haspopup="menu">${icon('dots', 17)}</button>${toolBtn('del', 'ed_delete', 'del')}
      </div>`;
  li.innerHTML = `
    <div class="gutter">
      <span class="num">${n}<span class="kind">${icon(kindIcon(step), 13)}</span></span>
      ${step.shot ? tools : ''}
    </div>
    <div class="content">
      <div class="text-row"><div class="text" contenteditable="plaintext-only" spellcheck="true" role="textbox" aria-label="${t('ed_stepN', { n })}"></div><button type="button" class="reset-text" title="${t('ed_autoText')}" aria-label="${t('ed_autoText')}" hidden>${icon('reset', 16)}</button>${step.shot ? '' : tools.replace('class="tools"', 'class="tools row"')}</div>
    </div>`;
  const text = li.querySelector<HTMLElement>('.text')!;
  text.dataset.ph = auto || t('ed_stepPh');
  text.textContent = stepText(step, guide.lang);
  const reset = li.querySelector<HTMLButtonElement>('.reset-text')!;
  reset.hidden = !step.text || !auto;
  text.addEventListener('input', () => {
    const v = text.innerText.replace(/\s+/g, ' ').trim();
    step.text = v === auto ? undefined : v;
    reset.hidden = !step.text || !auto;
    softCommit();
  });
  text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      text.blur();
    }
  });
  reset.addEventListener('click', () => {
    step.text = undefined;
    text.textContent = autoText(step, guide.lang);
    reset.hidden = true;
    commit();
  });
  const content = li.querySelector<HTMLElement>('.content')!;
  if (step.more?.length) content.appendChild(moreBox(step));
  if (step.note) content.appendChild(noteBox(step));
  if (step.shot) content.appendChild(shotFigure(step, n));
  li.querySelector<HTMLButtonElement>('[data-act="up"]')!.disabled = i === 0;
  li.querySelector<HTMLButtonElement>('[data-act="down"]')!.disabled = i === guide.steps.length - 1;
  li.querySelector<HTMLButtonElement>('[data-act="more"]')!.addEventListener('click', (e) => stepMenu(step, e.currentTarget as HTMLButtonElement));
  li.querySelectorAll<HTMLButtonElement>('.tools [data-act]:not([data-act="more"])').forEach((b) => b.addEventListener('click', () => stepAction(step, b.dataset.act!)));
  li.addEventListener('focusin', () => (currentStep = step.id));
  li.addEventListener('pointerdown', () => (currentStep = step.id));
  bindDrag(li, step);
  return li;
}

/** Instruccions de més del pas: una línia editable per a cadascuna, amb un botó per treure-la. */
function moreBox(step: Step): HTMLElement {
  const box = document.createElement('ul');
  box.className = 'more-lines';
  (step.more ?? []).forEach((line, k) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="bullet" aria-hidden="true">›</span><div class="more-text" contenteditable="plaintext-only" spellcheck="true" role="textbox" aria-label="${t('ed_linePh')}"></div><button type="button" title="${t('ed_removeLine')}" aria-label="${t('ed_removeLine')}">${icon('close', 14)}</button>`;
    const txt = li.querySelector<HTMLElement>('.more-text')!;
    txt.dataset.ph = t('ed_linePh');
    txt.textContent = line;
    txt.addEventListener('input', () => {
      step.more![k] = txt.innerText.replace(/\s+/g, ' ').trim();
      softCommit();
    });
    txt.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addLine(step, k + 1);
      } else if (e.key === 'Backspace' && !txt.textContent) {
        e.preventDefault();
        removeLine(step, k);
      }
    });
    li.querySelector('button')!.addEventListener('click', () => removeLine(step, k));
    box.appendChild(li);
  });
  return box;
}

function addLine(step: Step, at?: number): void {
  step.more = [...(step.more ?? [])];
  const k = at ?? step.more.length;
  step.more.splice(k, 0, '');
  commit();
  renderSteps();
  document.querySelectorAll<HTMLElement>(`.step[data-id="${step.id}"] .more-text`)[k]?.focus();
}

function removeLine(step: Step, k: number): void {
  step.more = (step.more ?? []).filter((_, i) => i !== k);
  if (!step.more.length) delete step.more;
  commit();
  renderSteps();
  const rest = document.querySelectorAll<HTMLElement>(`.step[data-id="${step.id}"] .more-text`);
  (rest[Math.max(0, k - 1)] ?? document.querySelector<HTMLElement>(`.step[data-id="${step.id}"] .text`))?.focus();
}

/** Menú «⋯» d'un pas: afegir una instrucció, duplicar-lo o ajuntar-lo amb el següent. */
function stepMenu(step: Step, anchor: HTMLButtonElement): void {
  document.querySelector('.pop-menu')?.remove();
  const idx = guide.steps.indexOf(step);
  const next = guide.steps[idx + 1];
  const canMerge = !!next && !isSection(next);
  const menu = document.createElement('div');
  menu.className = 'pop-menu';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = `
    <button type="button" role="menuitem" data-m="line">${icon('addline', 17)}<span>${t('ed_addLine')}</span></button>
    <button type="button" role="menuitem" data-m="dup">${icon('copy', 17)}<span>${t('ed_duplicate')}</span></button>
    <button type="button" role="menuitem" data-m="merge"${canMerge ? '' : ' disabled'}>${icon('merge', 17)}<span>${t('ed_merge')}</span></button>`;
  document.body.appendChild(menu);
  const r = anchor.getBoundingClientRect();
  const mw = menu.offsetWidth;
  const mh = menu.offsetHeight;
  const left = Math.min(window.innerWidth - mw - 8, Math.max(8, r.right + 6));
  const top = Math.min(window.innerHeight - mh - 8, Math.max(8, r.top - 4));
  Object.assign(menu.style, { left: `${left}px`, top: `${top}px` });
  anchor.setAttribute('aria-expanded', 'true');
  const close = () => {
    menu.remove();
    anchor.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
    window.removeEventListener('resize', close);
    window.removeEventListener('scroll', close, true);
  };
  const outside = (e: Event) => {
    if (!menu.contains(e.target as Node) && e.target !== anchor && !anchor.contains(e.target as Node)) close();
  };
  document.addEventListener('pointerdown', outside, true);
  window.addEventListener('resize', close);
  window.addEventListener('scroll', close, true);
  menu.addEventListener('keydown', (e) => {
    const items = [...menu.querySelectorAll<HTMLButtonElement>('button:not([disabled])')];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') {
      close();
      anchor.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      items[(at + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus();
    }
  });
  menu.querySelectorAll<HTMLButtonElement>('[data-m]').forEach((b) =>
    b.addEventListener('click', () => {
      close();
      const m = b.dataset.m;
      if (m === 'line') addLine(step);
      else if (m === 'dup') duplicateStep(step);
      else if (m === 'merge') mergeStep(step);
    }),
  );
  menu.querySelector<HTMLButtonElement>('button')!.focus();
}

/** Còpia del pas just a sota (la mateixa captura, amb els seus retocs), per fer-hi una altra indicació. */
function duplicateStep(step: Step): void {
  const copy: Step = { ...structuredClone(step), id: newId(), at: Date.now() };
  if (!copy.text) copy.text = stepText(step, guide.lang);
  insertStep(guide.steps.indexOf(step) + 1, copy);
}

/**
 * Ajunta el pas amb el següent: el text del següent (i les seves instruccions de més) passen a ser instruccions
 * de més d'aquest pas. Es queda la imatge del primer pas que en tingui; els consells s'uneixen.
 */
function mergeStep(step: Step): void {
  const idx = guide.steps.indexOf(step);
  const next = guide.steps[idx + 1];
  if (!next || isSection(next)) return;
  const nextText = stepText(next, guide.lang).trim();
  step.text = stepText(step, guide.lang);
  step.more = [...(step.more ?? []), ...(nextText ? [nextText] : []), ...moreOf(next)];
  if (!step.more.length) delete step.more;
  if (!step.shot && next.shot) {
    step.shot = next.shot;
    step.vw = next.vw;
    step.vh = next.vh;
    step.box = next.box;
    step.point = next.point;
    step.edits = next.edits;
    step.found = next.found;
    step.url = step.url ?? next.url;
  }
  if (next.note?.text.trim()) {
    if (!step.note?.text.trim()) step.note = next.note;
    else if (step.note.kind === next.note.kind && step.note.text.trim() !== next.note.text.trim()) step.note = { ...step.note, text: `${step.note.text.trim()} ${next.note.text.trim()}` };
  }
  guide.steps.splice(idx + 1, 1);
  commit();
  renderSteps();
  actionToast(t('ed_merged'), t('ed_undo'), undo);
}

function noteBox(step: Step): HTMLElement {
  const note = step.note!;
  const box = document.createElement('div');
  box.className = `note ${note.kind}`;
  box.innerHTML = `${icon(note.kind === 'warn' ? 'warn' : 'tip', 18)}<div class="note-text" contenteditable="plaintext-only" spellcheck="true" role="textbox"></div><button type="button" title="${t('ed_removeNote')}" aria-label="${t('ed_removeNote')}">${icon('close', 15)}</button>`;
  const txt = box.querySelector<HTMLElement>('.note-text')!;
  txt.dataset.ph = t(note.kind === 'warn' ? 'ed_warnPh' : 'ed_notePh');
  txt.textContent = note.text;
  txt.addEventListener('input', () => {
    note.text = txt.innerText.trim();
    softCommit();
  });
  box.querySelector('button')!.addEventListener('click', () => {
    step.note = undefined;
    box.remove();
    commit();
  });
  return box;
}

function shotFigure(step: Step, n: number): HTMLElement {
  const fig = document.createElement('figure');
  fig.className = 'shot';
  const zoomable = guide.imageMode === 'zoom' && !step.edits?.crop && !!(step.box || step.point) && !['open', 'switch', 'capture'].includes(step.kind);
  const isFull = !!step.edits?.full;
  const host = hostsOf(guide).get(step.id);
  const found = step.found?.length
    ? `<div class="found" role="note">${icon('shield', 16)}<span>${t('ed_found')}</span><button type="button" class="btn small primary" data-a="blurFound">${icon('hide', 14)}<span>${t('ed_foundBlur')}</span></button><button type="button" class="btn small ghost" data-a="keep">${t('ed_dismiss')}</button></div>`
    : '';
  fig.innerHTML = `${found}<div class="bar" aria-hidden="true"><i></i><i></i><i></i>${host ? `<span class="addr">${icon('lock', 11)}<span>${escapeHtml(host)}</span></span>` : ''}</div><img alt="" />
    <button type="button" class="shot-more" aria-expanded="false" title="${t('ed_imageMore')}" aria-label="${t('ed_imageMore')}">${icon('dots', 18)}</button>
    <div class="shot-tools">
      <button type="button" data-a="edit" title="${t('ed_editImage')}">${icon('crop', 15)}<span>${t('ed_editImage')}</span></button>
      <button type="button" data-a="hide" title="${t('ed_hideInfo')}">${icon('hide', 15)}<span>${t('ed_hideInfo')}</span></button>
      ${zoomable ? `<button type="button" data-a="full">${icon(isFull ? 'shrink' : 'expand', 15)}<span>${t(isFull ? 'ed_zoomImage' : 'ed_fullImage')}</span></button>` : ''}
      <button type="button" data-a="replace" title="${t('ed_replaceImage')}" aria-label="${t('ed_replaceImage')}">${icon('upload', 15)}<span class="m-only">${t('ed_replaceImage')}</span></button>
      <button type="button" data-a="remove" title="${t('ed_removeImage')}" aria-label="${t('ed_removeImage')}">${icon('noimage', 15)}<span class="m-only">${t('ed_removeImage')}</span></button>
    </div>`;
  const img = fig.querySelector('img')!;
  img.alt = stepText(step, guide.lang);
  img.addEventListener('click', () => void editImage(step, n));
  fig.querySelectorAll<HTMLButtonElement>('[data-a]').forEach((b) =>
    b.addEventListener('click', () => {
      const a = b.dataset.a;
      fig.classList.remove('tools-open');
      if (a === 'edit') void editImage(step, n);
      else if (a === 'hide') void editImage(step, n, 'hide');
      else if (a === 'blurFound') {
        blurFound(step);
        commit();
        renderSteps();
      } else if (a === 'keep') {
        delete step.found;
        commit();
        renderSteps();
      }
      else if (a === 'full') {
        step.edits = { hides: [], ...step.edits, full: !step.edits?.full };
        commit();
        renderSteps();
      } else if (a === 'replace') pickImage((blob, w, h) => void replaceImage(step, blob, w, h));
      else if (a === 'remove') {
        step.shot = undefined;
        commit();
        renderSteps();
      }
    }),
  );
  // Al mòbil, les eines de la imatge s'amaguen darrere d'un botó «⋯» per no tapar la captura
  const more = fig.querySelector<HTMLButtonElement>('.shot-more')!;
  more.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = fig.classList.toggle('tools-open');
    more.setAttribute('aria-expanded', String(open));
  });
  void paintImage(step, img);
  return fig;
}

function renderKey(step: Step): string {
  return JSON.stringify([step.shot, step.edits, step.box, step.point, step.vw, guide.imageMode, guide.showMark, guide.color, step.kind]);
}

async function paintImage(step: Step, img: HTMLImageElement): Promise<void> {
  const key = renderKey(step);
  const cached = rendered.get(step.id);
  if (cached?.key === key) {
    img.src = cached.url;
    return;
  }
  const blob = step.shot ? await getShot(step.shot) : undefined;
  if (!blob) return;
  const canvas = await renderStep(step, blob, { mode: guide.imageMode, showMark: guide.showMark, color: guide.color, maxWidth: 1600 });
  const url = URL.createObjectURL(await canvasToBlob(canvas, 'image/jpeg', 0.9));
  if (cached) URL.revokeObjectURL(cached.url);
  rendered.set(step.id, { key, url });
  img.src = url;
}

function refreshImages(): void {
  document.querySelectorAll<HTMLElement>('.step').forEach((li) => {
    const step = guide.steps.find((s) => s.id === li.dataset.id);
    const img = li.querySelector<HTMLImageElement>('.shot img');
    if (step && img) void paintImage(step, img);
  });
}

async function editImage(step: Step, n: number, start?: Tool): Promise<void> {
  const blob = step.shot ? await getShot(step.shot) : undefined;
  if (!blob) return;
  const edits = await openImageEditor(step, blob, n, start);
  if (!edits) return;
  step.edits = edits;
  commit();
  renderSteps();
}

function stepAction(step: Step, act: string): void {
  const idx = guide.steps.indexOf(step);
  switch (act) {
    case 'up':
    case 'down': {
      const to = act === 'up' ? idx - 1 : idx + 1;
      if (to < 0 || to >= guide.steps.length) return;
      guide.steps.splice(idx, 1);
      guide.steps.splice(to, 0, step);
      commit();
      renderSteps();
      focusStepTool(step.id, act);
      break;
    }
    case 'tip':
    case 'warn':
      step.note = { kind: act, text: step.note?.text ?? '' };
      commit();
      renderSteps();
      document.querySelector<HTMLElement>(`.step[data-id="${step.id}"] .note-text`)?.focus();
      break;
    case 'del':
      guide.steps.splice(idx, 1);
      commit();
      renderSteps();
      actionToast(t('ed_deleted'), t('ed_undo'), undo);
      break;
  }
}

function focusStepTool(id: string, act: string): void {
  const b = document.querySelector<HTMLButtonElement>(`[data-id="${id}"] [data-act="${act}"]`);
  if (b && !b.disabled) b.focus();
  else document.querySelector<HTMLElement>(`[data-id="${id}"] .text, [data-id="${id}"] .sec-text`)?.focus();
}

function textStep(): Step {
  return { id: newId(), kind: 'note', text: '', at: Date.now() };
}

function sectionStep(): Step {
  return { id: newId(), kind: 'section', text: '', at: Date.now() };
}

function imageStep(shot: string, w: number, h: number): Step {
  return { id: newId(), kind: 'capture', shot, vw: w, vh: h, at: Date.now() };
}

function insertStep(index: number, step: Step): void {
  guide.steps.splice(index, 0, step);
  commit();
  renderSteps();
  const el = document.querySelector<HTMLElement>(`[data-id="${step.id}"] .text, [data-id="${step.id}"] .sec-text`);
  el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  if (step.kind === 'note' || step.kind === 'section') el?.focus();
}

// ─── Imatges de l'ordinador i enganxades ────────────────────────────────────────────────

async function storeImage(file: Blob): Promise<{ id: string; w: number; h: number } | null> {
  if (!file.type.startsWith('image/')) return null;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return null;
  const w = bmp.width;
  const h = bmp.height;
  bmp.close();
  const id = `shot-${newId()}`;
  await putShot(id, file);
  return { id, w, h };
}

function pickImage(done: (shot: string, w: number, h: number) => void): void {
  const input = $('fileInput') as HTMLInputElement;
  input.value = '';
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    const s = await storeImage(file);
    if (s) done(s.id, s.w, s.h);
  };
  input.click();
}

async function replaceImage(step: Step, shot: string, w: number, h: number): Promise<void> {
  step.shot = shot;
  step.vw = w;
  step.vh = h;
  step.box = undefined;
  step.point = undefined;
  step.edits = undefined;
  commit();
  renderSteps();
}

async function onPaste(e: ClipboardEvent): Promise<void> {
  const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
  if (!file) return;
  e.preventDefault();
  const s = await storeImage(file);
  if (!s) return;
  const step = guide.steps.find((x) => x.id === currentStep && !isSection(x));
  if (step) {
    await replaceImage(step, s.id, s.w, s.h);
    actionToast(t('ed_imagePasted', { n: numbering(guide).get(step.id) ?? 1 }), t('ed_undo'), undo);
  } else insertStep(guide.steps.length, imageStep(s.id, s.w, s.h));
}

// ─── Arrossegar per canviar l'ordre ────────────────────────────────────────────────────

function bindDrag(li: HTMLLIElement, step: Step): void {
  const handle = li.querySelector<HTMLElement>('.handle')!;
  handle.addEventListener('dragstart', (e) => {
    dragId = step.id;
    e.dataTransfer?.setData('text/plain', step.id);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer?.setDragImage(li, 30, 30);
    li.classList.add('dragging');
  });
  handle.addEventListener('dragend', () => {
    dragId = '';
    document.querySelectorAll('.step, .section').forEach((x) => x.classList.remove('dragging', 'drop-before', 'drop-after'));
  });
  li.addEventListener('dragover', (e) => {
    if (!dragId || dragId === step.id) return;
    e.preventDefault();
    const r = li.getBoundingClientRect();
    const before = e.clientY < r.top + r.height / 2;
    li.classList.toggle('drop-before', before);
    li.classList.toggle('drop-after', !before);
  });
  li.addEventListener('dragleave', () => li.classList.remove('drop-before', 'drop-after'));
  li.addEventListener('drop', (e) => {
    if (!dragId || dragId === step.id) return;
    e.preventDefault();
    const before = li.classList.contains('drop-before');
    const from = guide.steps.findIndex((s) => s.id === dragId);
    const [moved] = guide.steps.splice(from, 1);
    let to = guide.steps.indexOf(step);
    if (!before) to++;
    guide.steps.splice(to, 0, moved);
    dragId = '';
    commit();
    renderSteps();
  });
}

// ─── Exportació ───────────────────────────────────────────────────────────────────────

const FORMATS: Array<{ id: ExportFormat; icon: string; label: MsgKey; hint: MsgKey }> = [
  { id: 'pdf', icon: 'pdf', label: 'exp_pdf', hint: 'exp_pdfHint' },
  { id: 'docx', icon: 'word', label: 'exp_docx', hint: 'exp_docxHint' },
  { id: 'gdocs', icon: 'gdoc', label: 'exp_gdocs', hint: 'exp_gdocsHint' },
  { id: 'html', icon: 'html', label: 'exp_html', hint: 'exp_htmlHint' },
  { id: 'copy', icon: 'copy', label: 'exp_copy', hint: 'exp_copyHint' },
  { id: 'md', icon: 'markdown', label: 'exp_md', hint: 'exp_mdHint' },
  { id: 'pasapas', icon: 'file', label: 'exp_pasapas', hint: 'exp_pasapasHint' },
];

let mainFormat: ExportFormat = 'pdf';

function bindExport(): void {
  const menu = $('exportMenu');
  const btn = $('exportMenuBtn');
  menu.innerHTML = FORMATS.map(
    (f, i) =>
      `${i === 5 ? '<div class="menu-sep"></div>' : ''}<button type="button" role="menuitem" data-f="${f.id}"><span class="mi">${icon(f.icon, 20)}</span><span><strong>${t(f.label)}</strong><small>${t(f.hint)}</small></span></button>`,
  ).join('');
  const toggle = (open: boolean) => {
    menu.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) menu.querySelector<HTMLButtonElement>('button')?.focus();
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggle(menu.hidden);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!menu.hidden && !menu.contains(e.target as Node) && !btn.contains(e.target as Node)) toggle(false);
  });
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      toggle(false);
      btn.focus();
    }
  });
  menu.querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
    b.addEventListener('click', () => {
      toggle(false);
      const f = b.dataset.f as ExportFormat;
      if (f !== 'pasapas') setMainFormat(f);
      void doExport(f);
    }),
  );
  $('exportMain').addEventListener('click', () => void doExport(mainFormat));
  void loadSettings().then((s) => setMainFormat(s.exportFormat === 'pasapas' ? 'pdf' : s.exportFormat));
}

function setMainFormat(f: ExportFormat): void {
  mainFormat = f;
  const def = FORMATS.find((x) => x.id === f)!;
  $('exportMainLabel').textContent = t(def.label);
  const ico = $('exportMain').querySelector('svg');
  if (ico) ico.outerHTML = icon(f === 'copy' ? 'copy' : f === 'gdocs' ? 'external' : 'download', 18);
  void saveSettings({ exportFormat: f });
}

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function doExport(format: ExportFormat): Promise<void> {
  await saveNow();
  const label = t(FORMATS.find((f) => f.id === format)!.label);
  actionToast(t('exp_working', { format: label }), '', null, 0);
  try {
    if (format === 'pasapas') {
      const name = fileName(guide, 'pasapas');
      download(await buildGuideFile(guide, getShot), name);
      actionToast(t('exp_done', { file: name }));
      return;
    }
    const images = await prepareImages(guide, getShot, format === 'copy' || format === 'gdocs' ? 1000 : 1500);
    let blob: Blob;
    let name: string;
    switch (format) {
      case 'docx':
        blob = buildDocx(guide, images);
        name = fileName(guide, 'docx');
        break;
      case 'html':
        blob = new Blob([buildHtml(guide, images)], { type: 'text/html' });
        name = fileName(guide, 'html');
        break;
      case 'md':
        blob = buildMarkdownZip(guide, images);
        name = fileName(guide, 'zip');
        break;
      case 'copy':
      case 'gdocs': {
        const { html, text } = buildClipboard(guide, images);
        await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]);
        if (format === 'gdocs') {
          // Google Docs: un document nou al compte de l'usuari, on només cal enganxar (sense cap permís ni connexió de l'extensió)
          window.open('https://docs.new', '_blank', 'noopener');
          actionToast(t('exp_gdocsDone'), '', null, 9000);
        } else actionToast(t('exp_copied'));
        return;
      }
      default:
        blob = buildPdf(guide, images);
        name = fileName(guide, 'pdf');
    }
    download(blob, name);
    actionToast(t('exp_done', { file: name }));
  } catch (err) {
    console.warn('Pas a pas: exportació', err);
    actionToast(t('exp_error'), '', null, 4000, true);
  }
}

// ─── Presentació ───────────────────────────────────────────────────────────────────────

let prIndex = 0;

function bindPresenter(): void {
  $('presentBtn').addEventListener('click', () => void openPresenter(0));
  $('prClose').addEventListener('click', closePresenter);
  $('prPrev').addEventListener('click', () => void showSlide(prIndex - 1));
  $('prNext').addEventListener('click', () => void showSlide(prIndex + 1));
  $('presenter').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') void showSlide(prIndex + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') void showSlide(prIndex - 1);
    else if (e.key === 'Home') void showSlide(0);
    else if (e.key === 'End') void showSlide(guide.steps.length - 1);
    else if (e.key === 'Escape') closePresenter();
    else return;
    e.preventDefault();
  });
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && !$('presenter').hidden) closePresenter();
  });
  $('prImg').addEventListener('click', () => void showSlide(prIndex + 1));
}

async function openPresenter(index: number): Promise<void> {
  if (!guide.steps.length) return;
  await saveNow();
  const pr = $('presenter');
  pr.hidden = false;
  pr.focus();
  await pr.requestFullscreen?.().catch(() => undefined);
  void showSlide(index);
}

function closePresenter(): void {
  $('presenter').hidden = true;
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
}

async function showSlide(i: number): Promise<void> {
  if (i < 0 || i >= guide.steps.length) return;
  prIndex = i;
  const step = guide.steps[i];
  const sec = isSection(step);
  $('presenter').classList.toggle('is-section', sec);
  $('prNum').hidden = sec;
  $('prNum').textContent = sec ? '' : String(numbering(guide).get(step.id));
  $('prText').textContent = sec ? step.text?.trim() || '' : stepText(step, guide.lang);
  const more = sec ? [] : moreOf(step);
  const prMore = $('prMore');
  prMore.hidden = !more.length;
  prMore.innerHTML = more.map((l) => `<li>${escapeHtml(l)}</li>`).join('');
  const note = $('prNote');
  note.hidden = !step.note?.text.trim();
  note.textContent = step.note?.text.trim() ?? '';
  $('prCount').textContent = t('pr_of', { n: i + 1, total: guide.steps.length });
  $('prBar').style.width = `${((i + 1) / guide.steps.length) * 100}%`;
  ($('prPrev') as HTMLButtonElement).disabled = i === 0;
  ($('prNext') as HTMLButtonElement).disabled = i === guide.steps.length - 1;
  const img = $('prImg') as HTMLImageElement;
  img.hidden = !step.shot || sec;
  if (step.shot) await paintImage(step, img);
}

// ─── Teclat, avisos i confirmacions ────────────────────────────────────────────────────

function bindKeys(): void {
  document.addEventListener('keydown', (e) => {
    if (!$('presenter').hidden || ($('imgDlg') as HTMLDialogElement).open) return;
    const mod = e.ctrlKey || e.metaKey;
    const inText = (e.target as HTMLElement)?.isContentEditable || (e.target as HTMLElement)?.tagName === 'INPUT';
    if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey && !inText) {
      e.preventDefault();
      undo();
    } else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) && !inText) {
      e.preventDefault();
      redo();
    } else if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      void saveNow();
    } else if (e.key === 'F5' && !mod) {
      e.preventDefault();
      void openPresenter(0);
    }
  });
  window.addEventListener('beforeunload', () => {
    if (saveTimer) void saveNow();
  });
}

let toastEl: HTMLElement | null = null;
let toastTimer = 0;

function actionToast(message: string, actionLabel = '', action: (() => void) | null = null, ms = 3200, error = false): void {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = message;
  toastEl.classList.toggle('error', error);
  if (actionLabel && action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tbtn';
    b.textContent = actionLabel;
    b.addEventListener('click', () => {
      action();
      toastEl?.classList.remove('show');
    });
    toastEl.appendChild(b);
    toastEl.style.pointerEvents = 'auto';
  } else toastEl.style.pointerEvents = 'none';
  toastEl.classList.add('show');
  window.clearTimeout(toastTimer);
  if (ms > 0) toastTimer = window.setTimeout(() => toastEl?.classList.remove('show'), ms);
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
