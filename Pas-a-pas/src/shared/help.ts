// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Instruccions de Pas a pas: una finestra amb vuit diapositives il·lustrades i animades
 * (com funciona i què pot fer). La comparteixen la finestra emergent, la biblioteca, l'editor i la benvinguda.
 */
import './help.css';
import { autoText } from '../core/describe';
import { FOOT_BOLD } from '../core/guideStyle';
import { LANGUAGES, getLang, t, type MsgKey } from '../i18n';
import { icon, iconPaths } from './icons';
import type { Step } from './types';
import { escapeHtml } from './ui';

const SLIDES = 8;
const B = '#7c3aed';
const BD = '#5b21b6';

/** Instrucció automàtica d'un pas d'exemple, en l'idioma indicat (la mateixa frase que surt a les guies). */
function sample(kind: 'click' | 'type' | 'select', lang: string): string {
  const step: Step = kind === 'click'
    ? { id: 'h', kind: 'click', target: 'button', label: t('help_pCreate'), at: 0 }
    : kind === 'type'
      ? { id: 'h', kind: 'type', target: 'field', label: t('help_pTitle'), at: 0 }
      : { id: 'h', kind: 'select', target: 'list', label: t('help_pGroup'), value: '1B', at: 0 };
  return autoText(step, lang);
}

const e = escapeHtml;
const foot = (x: number, y: number, rot: number, sc: number, left: boolean, fill = B, extra = '') =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${left ? -sc : sc} ${sc})" fill="${fill}"${extra}>${FOOT_BOLD}</g>`;
const ico = (name: string, x: number, y: number, s: number, color: string, w = 2) =>
  `<g transform="translate(${x} ${y}) scale(${s / 24})" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${iconPaths(name)}</g>`;
const cursor = (x: number, y: number, cls = '') =>
  `<g class="h-cur ${cls}" transform="translate(${x} ${y})"><path d="M0 0l12.5 7.6-5.4 1.2 3.2 6-2.5 1.3-3.2-6.1L0 14z" fill="#1b1034" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></g>`;
/** Finestra de navegador: marc, barra amb tres punts i adreça. */
const browser = (x: number, y: number, w: number, h: number, url: string, ext = false) => `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="#fff" stroke="#e2dcf3"/>
  <path d="M${x} ${y + 9}a9 9 0 0 1 9-9h${w - 18}a9 9 0 0 1 9 9v9H${x}z" fill="#efecf6"/>
  <circle cx="${x + 10}" cy="${y + 9}" r="2.4" fill="#f87171"/><circle cx="${x + 18}" cy="${y + 9}" r="2.4" fill="#fbbf24"/><circle cx="${x + 26}" cy="${y + 9}" r="2.4" fill="#34d399"/>
  <rect x="${x + 36}" y="${y + 4}" width="${w - (ext ? 66 : 44)}" height="10" rx="5" fill="#fff"/>
  <text x="${x + 42}" y="${y + 11.6}" class="h-url">${e(url)}</text>
  ${ext ? `<rect class="h-ext" x="${x + w - 24}" y="${y + 2}" width="16" height="14" rx="4" fill="${B}" fill-opacity=".14"/>${foot(x + w - 16, y + 9.5, 30, 0.13, false)}` : ''}`;
/** Text que s'ajusta a l'amplada (dins d'un foreignObject). */
const fo = (x: number, y: number, w: number, h: number, html: string, cls = '') =>
  `<foreignObject x="${x}" y="${y}" width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" class="h-fo ${cls}">${html}</div></foreignObject>`;
const svg = (body: string) => `<svg viewBox="0 0 320 200" class="h-svg" aria-hidden="true">${body}</svg>`;

/** Il·lustració de cada diapositiva (1–8). */
function art(n: number): string {
  const lang = getLang();
  switch (n) {
    case 1: // Comença a enregistrar
      return svg(`${browser(14, 12, 292, 176, 'aula.escola.cat', true)}
        <rect x="34" y="44" width="110" height="9" rx="4" fill="#e9e5f5"/><rect x="34" y="60" width="80" height="7" rx="3.5" fill="#f1eef8"/>
        <rect x="34" y="84" width="120" height="70" rx="8" fill="#f6f4fb"/>
        <g class="h-pop">
          <rect x="166" y="34" width="128" height="122" rx="10" fill="#fff" stroke="#e2dcf3" filter="url(#hShadow)"/>
          ${foot(180, 50, 30, 0.17, false)}<text x="190" y="53" class="h-b">Pas a pas</text>
          <rect class="h-glow" x="174" y="66" width="112" height="44" rx="9" fill="url(#hGrad)"/>
          <circle cx="190" cy="88" r="9" fill="#fff" fill-opacity=".2"/><circle cx="190" cy="88" r="4.5" fill="#fb7185" stroke="#fff" stroke-width="1.6"/>
          ${fo(203, 72, 80, 34, e(t('pop_start')), 'h-start')}
          <rect x="174" y="120" width="70" height="7" rx="3.5" fill="#ede9fe"/><rect x="174" y="134" width="100" height="7" rx="3.5" fill="#f1eef8"/>
        </g>
        <circle class="h-rip h-rip0" cx="278" cy="100" r="10"/>
        ${cursor(278, 100, 'h-cur1')}
        <defs><linearGradient id="hGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#6d28d9"/></linearGradient>
        <filter id="hShadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="#2e1065" flood-opacity=".18"/></filter></defs>`);
    case 2: { // Fes la tasca: cada clic deixa una petjada
      const pts: Array<[number, number]> = [[86, 70], [170, 106], [170, 136]];
      return svg(`${browser(14, 12, 292, 176, 'aula.escola.cat')}
        <rect x="34" y="38" width="96" height="9" rx="4" fill="#e9e5f5"/>
        <rect x="40" y="60" width="70" height="20" rx="6" fill="#16a34a"/><text x="75" y="73.5" class="h-btn" text-anchor="middle">${e(t('help_pCreate'))}</text>
        <text x="40" y="110" class="h-lbl">${e(t('help_pTitle'))}</text><rect x="104" y="98" width="170" height="17" rx="5" fill="#fff" stroke="#d6d0e6"/>
        <text x="40" y="140" class="h-lbl">${e(t('help_pGroup'))}</text><rect x="104" y="128" width="170" height="17" rx="5" fill="#fff" stroke="#d6d0e6"/><path d="M262 135l3 3 3-3" stroke="#6b6488" fill="none" stroke-width="1.4"/>
        ${pts.map(([x, y], i) => `<circle class="h-rip h-rip${i + 1}" cx="${x}" cy="${y}" r="9"/>${foot(x + 14, y + 6, i % 2 ? 18 : -12, 0.2, i % 2 === 0, B, ` class="h-step h-step${i + 1}"`)}`).join('')}
        <g class="h-recbar"><rect x="92" y="160" width="136" height="20" rx="10" fill="#1b1034"/><circle cx="104" cy="170" r="3.5" fill="#fb7185"/>
          <text x="112" y="173.5" class="h-recl">${e(t('pop_recording'))}</text>
          <rect x="190" y="163" width="32" height="14" rx="7" fill="${B}"/>${ico('check', 199, 164, 12, '#fff', 3)}</g>
        ${cursor(0, 0, 'h-cur2')}`);
    }
    case 3: { // La instrucció s'escriu sola
      const rows: Array<[string, number]> = [[sample('click', lang), 0], [sample('type', lang), 1], [sample('select', lang), 2]];
      return svg(rows.map(([txt, i]) => {
        const y = 14 + i * 60;
        return `<g class="h-card h-card${i + 1}">
          <rect x="14" y="${y}" width="292" height="52" rx="10" fill="#fff" stroke="#e2dcf3" filter="url(#hShadow3)"/>
          <circle cx="36" cy="${y + 26}" r="12" fill="url(#hGrad3)"/><text x="36" y="${y + 30.5}" class="h-num" text-anchor="middle">${i + 1}</text>
          ${fo(56, y + 8, 160, 36, e(txt), 'h-instr')}
          <rect x="224" y="${y + 7}" width="74" height="38" rx="5" fill="#f6f4fb" stroke="#ebe6f5"/>
          <rect x="230" y="${y + 13}" width="34" height="4" rx="2" fill="#e2dcf3"/>
          ${i === 0 ? `<rect x="232" y="${y + 23}" width="26" height="12" rx="3" fill="#16a34a"/><rect x="229" y="${y + 20}" width="32" height="18" rx="5" fill="none" stroke="${B}" stroke-width="2"/>`
            : `<rect x="230" y="${y + 23}" width="62" height="12" rx="3" fill="#fff" stroke="#d6d0e6"/><rect x="227" y="${y + 20}" width="68" height="18" rx="5" fill="none" stroke="${B}" stroke-width="2"/>`}
        </g>`;
      }).join('') + `<defs><linearGradient id="hGrad3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="${BD}"/></linearGradient>
        <filter id="hShadow3" x="-10%" y="-20%" width="120%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#2e1065" flood-opacity=".12"/></filter></defs>`);
    }
    case 4: // Retoca-la: números, fletxes, consells i dades personals
      return svg(`<rect x="14" y="12" width="232" height="176" rx="10" fill="#fff" stroke="#e2dcf3"/>
        <rect x="26" y="24" width="80" height="8" rx="4" fill="#e9e5f5"/>
        <rect class="h-blur" x="170" y="22" width="64" height="12" rx="3" fill="#cfc9dd"/><text x="202" y="31" class="h-mail" text-anchor="middle">anna@…</text>
        <rect x="26" y="50" width="200" height="16" rx="5" fill="#fff" stroke="#d6d0e6"/>
        <rect x="26" y="76" width="200" height="30" rx="5" fill="#fff" stroke="#d6d0e6"/>
        <rect x="26" y="116" width="200" height="16" rx="5" fill="#fff" stroke="#d6d0e6"/>
        <rect x="26" y="148" width="56" height="18" rx="5" fill="#16a34a"/>
        <g class="h-a1"><circle cx="40" cy="58" r="8" fill="${B}"/><text x="40" y="61.5" class="h-num s" text-anchor="middle">1</text><rect x="52" y="52" width="70" height="12" rx="3" fill="#fff" stroke="${B}" stroke-width="1.4"/><rect x="57" y="56.5" width="54" height="3.5" rx="1.7" fill="#1b1034" fill-opacity=".55"/></g>
        <g class="h-a2"><circle cx="40" cy="91" r="8" fill="${B}"/><text x="40" y="94.5" class="h-num s" text-anchor="middle">2</text><rect x="52" y="85" width="96" height="12" rx="3" fill="#fff" stroke="${B}" stroke-width="1.4"/><rect x="57" y="89.5" width="80" height="3.5" rx="1.7" fill="#1b1034" fill-opacity=".55"/></g>
        <g class="h-a3"><rect x="22" y="144" width="64" height="26" rx="6" fill="none" stroke="${B}" stroke-width="2.4"/><path d="M146 170L94 158" stroke="${B}" stroke-width="2.8" stroke-linecap="round"/><path d="M92 157.5l10-5.5-2 9z" fill="${B}" stroke="${B}" stroke-width="2" stroke-linejoin="round"/></g>
        <g class="h-tip"><rect x="122" y="136" width="114" height="26" rx="8" fill="#fef3c7" stroke="#fcd34d"/>${ico('tip', 128, 141, 15, '#b45309', 2.2)}<rect x="148" y="145" width="78" height="3.5" rx="1.7" fill="#92400e" fill-opacity=".5"/><rect x="148" y="152" width="52" height="3.5" rx="1.7" fill="#92400e" fill-opacity=".35"/></g>
        <g class="h-tools"><rect x="258" y="12" width="48" height="176" rx="12" fill="#fff" stroke="#e2dcf3"/>
          ${['step', 'arrow', 'rect', 'tip', 'hide', 'crop'].map((n, i) => `<rect x="266" y="${22 + i * 27}" width="32" height="22" rx="6" fill="${i === 0 ? '#ede9fe' : '#f8f7fc'}"/>${ico(n, 273, 25 + i * 27, 16, i === 4 ? '#e11d48' : BD)}`).join('')}</g>`);
    case 5: // Presenta-la a classe
      return svg(`<rect x="14" y="10" width="292" height="164" rx="10" fill="#120b26"/>
        <text x="28" y="27" class="h-count">2 / 9</text>
        <rect x="70" y="30" width="180" height="96" rx="6" fill="#fff"/>
        <rect x="80" y="40" width="70" height="6" rx="3" fill="#e9e5f5"/><rect x="80" y="54" width="44" height="14" rx="4" fill="#16a34a"/><rect x="77" y="51" width="50" height="20" rx="6" fill="none" stroke="${B}" stroke-width="2"/>
        <rect x="80" y="82" width="160" height="10" rx="3" fill="#f1eef8"/><rect x="80" y="98" width="160" height="10" rx="3" fill="#f1eef8"/>
        <g class="h-slide-in"><circle cx="96" cy="146" r="11" fill="${B}"/><text x="96" y="150" class="h-num" text-anchor="middle">2</text>
          ${fo(112, 136, 170, 22, e(sample('click', lang)), 'h-pres')}</g>
        <circle cx="34" cy="146" r="10" fill="#fff" fill-opacity=".12"/>${ico('left', 27, 139, 14, '#fff')}
        <circle cx="286" cy="146" r="10" fill="#fff" fill-opacity=".12"/>${ico('right', 279, 139, 14, '#fff')}
        <rect x="14" y="10" width="292" height="3" rx="1.5" fill="#fff" fill-opacity=".1"/><rect class="h-prog" x="14" y="10" width="66" height="3" rx="1.5" fill="${B}"/>
        <path d="M120 174h80l10 18h-100z" fill="#e9e5f5"/>`);
    case 6: { // Comparteix-la
      const out: Array<[string, string, string]> = [['pdf', 'PDF', '#dc2626'], ['word', 'Word', '#2563eb'], ['gdoc', 'Google Docs', '#1a73e8'], ['html', 'Web', B], ['markdown', 'Markdown', '#334155'], ['file', '.pasapas', BD]];
      return svg(`<g class="h-doc"><rect x="126" y="40" width="68" height="88" rx="8" fill="#fff" stroke="#e2dcf3" filter="url(#hShadow6)"/>
          ${foot(160, 66, 30, 0.24, false)}<rect x="138" y="92" width="44" height="5" rx="2.5" fill="#e9e5f5"/><rect x="138" y="102" width="34" height="5" rx="2.5" fill="#f1eef8"/><rect x="138" y="112" width="40" height="5" rx="2.5" fill="#f1eef8"/></g>
        ${out.map(([n, label, c], i) => {
          const x = i % 2 ? 222 : 20, y = 30 + Math.floor(i / 2) * 52;
          return `<g class="h-out h-out${i + 1}"><rect x="${x}" y="${y}" width="78" height="36" rx="10" fill="#fff" stroke="#e2dcf3"/>${ico(n, x + 8, y + 8, 20, c)}${fo(x + 31, y + 4, 45, 28, e(label), 'h-ol')}</g>`;
        }).join('')}
        <path class="h-ray" d="M126 60L100 50M194 60L222 50M126 84H100M194 84H222M126 112L100 152M194 112L222 152" stroke="#c4b5fd" stroke-width="2" stroke-dasharray="3 4" fill="none"/>
        <defs><filter id="hShadow6" x="-30%" y="-20%" width="160%" height="150%"><feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="#2e1065" flood-opacity=".18"/></filter></defs>`);
    }
    case 7: // Vuit idiomes
      return svg(LANGUAGES.map((l, i) => {
        const x = 18 + (i % 4) * 72, y = 18 + Math.floor(i / 4) * 34;
        return `<g class="h-lang" data-l="${l.code}"><rect x="${x}" y="${y}" width="66" height="26" rx="13"/><text x="${x + 33}" y="${y + 17}" text-anchor="middle">${e(l.name)}</text></g>`;
      }).join('') + `<rect x="18" y="100" width="284" height="80" rx="12" fill="#fff" stroke="#e2dcf3"/>
        <circle cx="44" cy="140" r="13" fill="url(#hGrad7)"/><text x="44" y="144.5" class="h-num" text-anchor="middle">1</text>
        ${fo(64, 116, 226, 48, '<span id="hLangText"></span>', 'h-langtext')}
        <defs><linearGradient id="hGrad7" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="${BD}"/></linearGradient></defs>`);
    case 8: // Gratuïta i privada
    default:
      return svg(`<g class="h-shield"><path d="M160 22l46 18v34c0 28-20 50-46 60-26-10-46-32-46-60V40z" fill="url(#hGrad8)"/>
          <path d="M141 77l13 13 26-27" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
        ${[['help_free', 'star'], ['help_noAccount', 'user'], ['help_noAds', 'warn']].map(([k, n], i) =>
          `<g class="h-badge h-badge${i + 1}"><rect x="${14 + i * 100}" y="150" width="92" height="34" rx="17" fill="#fff" stroke="#e2dcf3"/>${ico(n, 22 + i * 100, 158, 18, i === 0 ? '#d97706' : BD)}${fo(42 + i * 100, 152, 62, 30, e(t(k as MsgKey)), 'h-bl')}</g>`).join('')}
        <defs><linearGradient id="hGrad8" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a78bfa"/><stop offset="1" stop-color="${BD}"/></linearGradient></defs>`);
  }
}

let dlg: HTMLDialogElement | null = null;
let cur = 1;
let langTimer = 0;

function render(): void {
  if (!dlg) return;
  window.clearInterval(langTimer);
  const stage = dlg.querySelector<HTMLElement>('.h-stage')!;
  stage.innerHTML = `<div class="h-art">${art(cur)}</div>
    <div class="h-text"><span class="h-pill">${cur} / ${SLIDES}</span>
      <h3>${e(t(`help_${cur}T` as MsgKey))}</h3><p>${e(t(`help_${cur}` as MsgKey))}</p></div>`;
  dlg.querySelectorAll<HTMLButtonElement>('.h-dot').forEach((d, i) => d.setAttribute('aria-current', String(i + 1 === cur)));
  dlg.querySelector<HTMLButtonElement>('.h-prev')!.disabled = cur === 1;
  const next = dlg.querySelector<HTMLButtonElement>('.h-next')!;
  next.innerHTML = cur === SLIDES ? `${icon('check', 18)}<span>${e(t('help_done'))}</span>` : `<span>${e(t('help_next'))}</span>${icon('right', 18)}`;
  if (cur === 7) {
    // Els idiomes s'il·luminen d'un en un, amb la mateixa instrucció traduïda; comença per l'idioma de la interfície
    const codes = LANGUAGES.map((l) => l.code);
    let k = Math.max(0, codes.indexOf(getLang()));
    const show = () => {
      const c = codes[k % codes.length];
      stage.querySelectorAll<SVGGElement>('.h-lang').forEach((g) => g.classList.toggle('on', g.dataset.l === c));
      const txt = stage.querySelector('#hLangText');
      if (txt) txt.textContent = sample('click', c);
      k++;
    };
    show();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) langTimer = window.setInterval(show, 1300);
  }
}

function go(n: number): void {
  if (n < 1) return;
  if (n > SLIDES) { dlg?.close(); return; }
  cur = n;
  render();
}

/** Obre la finestra d'instruccions (i la crea el primer cop). */
export function openHelp(start = 1): void {
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.className = 'modal help-dlg';
    dlg.setAttribute('aria-labelledby', 'helpTitle');
    dlg.innerHTML = `<div class="h-head"><img src="./favicon.svg" alt="" width="26" height="26" /><h2 id="helpTitle">${e(t('help_title'))}</h2>
        <button type="button" class="btn ghost icon-only h-close" aria-label="${e(t('close'))}" title="${e(t('close'))}">${icon('close', 18)}</button></div>
      <div class="h-stage" aria-live="polite"></div>
      <div class="h-nav"><button type="button" class="btn h-prev">${icon('left', 18)}<span>${e(t('help_prev'))}</span></button>
        <div class="h-dots">${Array.from({ length: SLIDES }, (_, i) => `<button type="button" class="h-dot" aria-label="${i + 1} / ${SLIDES}"></button>`).join('')}</div>
        <button type="button" class="btn primary h-next"></button></div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('.h-close')!.addEventListener('click', () => dlg!.close());
    dlg.querySelector('.h-prev')!.addEventListener('click', () => go(cur - 1));
    dlg.querySelector('.h-next')!.addEventListener('click', () => go(cur + 1));
    dlg.querySelectorAll('.h-dot').forEach((d, i) => d.addEventListener('click', () => go(i + 1)));
    dlg.addEventListener('click', (ev) => { if (ev.target === dlg) dlg!.close(); });
    dlg.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowRight') { ev.preventDefault(); go(cur + 1 > SLIDES ? SLIDES : cur + 1); }
      if (ev.key === 'ArrowLeft') { ev.preventDefault(); go(cur - 1); }
    });
    dlg.addEventListener('close', () => window.clearInterval(langTimer));
  }
  cur = start;
  render();
  dlg.showModal();
  dlg.querySelector<HTMLButtonElement>('.h-next')!.focus();
}

/** Connecta tots els botons «Instruccions» de la pàgina ([data-help]). */
export function mountHelp(): void {
  document.querySelectorAll<HTMLElement>('[data-help]').forEach((b) => b.addEventListener('click', () => openHelp()));
}
