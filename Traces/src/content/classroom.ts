// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Content script per a Google Classroom (autocontingut, sense imports):
 * - A les pàgines amb diversos treballs, mostra el botó «Analitza la classe» i, al costat
 *   de cada fitxer, una etiqueta compacta amb el resum de Traces.
 * - Llegeix la data de lliurament que mostra la pàgina perquè Traces la pugui comparar
 *   amb el procés de treball.
 * - Omple (sense enviar-lo) el camp de comentari privat quan el docent ho demana.
 * No llegeix res fins que el docent fa clic.
 */

const CLASS_BTN_ID = 'traces-classroom-analyze';
const STYLE_ID = 'traces-classroom-styles';
const CHIP_CLASS = 'traces-cr-chip';
const DUE_KEY = 'traces_due_v1';
const DOC_LINK_RE = /https:\/\/docs\.google\.com\/(document|presentation|spreadsheets)\/(?:(u\/\d+)\/)?d\/([a-zA-Z0-9_-]{20,})/;

interface LinkItem {
  url: string;
  docId: string;
  kind: 'document' | 'presentation' | 'spreadsheet';
  userPrefix: string;
}

interface ChipSummary {
  activeSeconds: number;
  progressivePct: number;
  bulkPct: number;
  sessions: number;
  days: number;
  mainAuthor: string;
  kind: string;
}


/* ── Idioma (aquest script és autocontingut: no pot importar el mòdul i18n) ── */
type UiLang = 'ca' | 'es' | 'en' | 'it' | 'eu' | 'gl' | 'pt' | 'fr';
const UI_LANGS: UiLang[] = ['ca', 'es', 'en', 'it', 'eu', 'gl', 'pt', 'fr'];

function pickLang(pref?: string): UiLang {
  if (pref && pref !== 'auto' && (UI_LANGS as string[]).includes(pref)) return pref as UiLang;
  for (const tag of [...(navigator.languages ?? []), navigator.language].filter(Boolean)) {
    const base = tag.toLowerCase().split(/[-_]/)[0];
    if ((UI_LANGS as string[]).includes(base)) return base as UiLang;
  }
  return 'en';
}

interface ClassroomTexts {
  analyzing: string;
  noData: string;
  failed: string;
  chipSheet: string;
  chipText: string;
  tooltip: string;
  sessions: [string, string];
  days: [string, string];
  button: string;
  progress: string;
  folderButton: string;
  folderTip: string;
  folderOpened: string;
}

const TEXTS: Record<UiLang, ClassroomTexts> = {
  ca: {
    analyzing: 'Analitzant',
    noData: 'Traces: sense dades',
    failed: 'No s’ha pogut analitzar',
    chipSheet: '{d} · {n} ses.',
    chipText: '{d} · {p} % escrit',
    tooltip: '{a}: {d} de treball actiu en {s} ({days}). {p} % escrit pas a pas · {b} % enganxat.',
    sessions: ['sessió', 'sessions'],
    days: ['dia', 'dies'],
    button: 'Analitza tota la classe ({n})',
    progress: 'Analitzant {a}/{b}…',
    folderButton: 'Analitza tota la classe',
    folderTip: 'Obre la carpeta de la tasca a Drive. Després, feu clic a la icona de Traces i l’anàlisi començarà sola.',
    folderOpened: 'Ara feu clic a la icona de Traces',
  },
  es: {
    analyzing: 'Analizando',
    noData: 'Traces: sin datos',
    failed: 'No se ha podido analizar',
    chipSheet: '{d} · {n} ses.',
    chipText: '{d} · {p} % escrito',
    tooltip: '{a}: {d} de trabajo activo en {s} ({days}). {p} % escrito paso a paso · {b} % pegado.',
    sessions: ['sesión', 'sesiones'],
    days: ['día', 'días'],
    button: 'Analizar toda la clase ({n})',
    progress: 'Analizando {a}/{b}…',
    folderButton: 'Analizar toda la clase',
    folderTip: 'Abre la carpeta de la tarea en Drive. Después, haz clic en el icono de Traces y el análisis empezará solo.',
    folderOpened: 'Ahora haz clic en el icono de Traces',
  },
  en: {
    analyzing: 'Analysing',
    noData: 'Traces: no data',
    failed: 'Could not analyse',
    chipSheet: '{d} · {n} sess.',
    chipText: '{d} · {p} % typed',
    tooltip: '{a}: {d} of active work in {s} ({days}). {p} % typed step by step · {b} % pasted.',
    sessions: ['session', 'sessions'],
    days: ['day', 'days'],
    button: 'Analyse the whole class ({n})',
    progress: 'Analysing {a}/{b}…',
    folderButton: 'Analyse the whole class',
    folderTip: 'Opens the assignment folder in Drive. Then click the Traces icon and the analysis starts on its own.',
    folderOpened: 'Now click the Traces icon',
  },
  it: {
    analyzing: 'Analisi in corso',
    noData: 'Traces: nessun dato',
    failed: 'Impossibile analizzare',
    chipSheet: '{d} · {n} sess.',
    chipText: '{d} · {p} % scritto',
    tooltip: '{a}: {d} di lavoro attivo in {s} ({days}). {p} % scritto passo dopo passo · {b} % incollato.',
    sessions: ['sessione', 'sessioni'],
    days: ['giorno', 'giorni'],
    button: 'Analizza tutta la classe ({n})',
    progress: 'Analisi {a}/{b}…',
    folderButton: 'Analizza tutta la classe',
    folderTip: 'Apre la cartella del compito in Drive. Poi fai clic sull’icona di Traces e l’analisi parte da sola.',
    folderOpened: 'Ora fai clic sull’icona di Traces',
  },
  eu: {
    analyzing: 'Aztertzen',
    noData: 'Traces: daturik ez',
    failed: 'Ezin izan da aztertu',
    chipSheet: '{d} · {n} saio',
    chipText: '{d} · {p} % idatzia',
    tooltip: '{a}: {d} lan aktibo, {s}tan ({days}). {p} % pausoz pauso idatzia · {b} % itsatsia.',
    sessions: ['saio', 'saio'],
    days: ['egun', 'egun'],
    button: 'Aztertu klase osoa ({n})',
    progress: 'Aztertzen {a}/{b}…',
    folderButton: 'Aztertu klase osoa',
    folderTip: 'Zereginaren karpeta irekitzen du Driven. Gero, egin klik Traces-en ikonoan eta azterketa bere kabuz hasiko da.',
    folderOpened: 'Orain egin klik Traces-en ikonoan',
  },
  gl: {
    analyzing: 'Analizando',
    noData: 'Traces: sen datos',
    failed: 'Non se puido analizar',
    chipSheet: '{d} · {n} ses.',
    chipText: '{d} · {p} % escrito',
    tooltip: '{a}: {d} de traballo activo en {s} ({days}). {p} % escrito paso a paso · {b} % pegado.',
    sessions: ['sesión', 'sesións'],
    days: ['día', 'días'],
    button: 'Analizar toda a clase ({n})',
    progress: 'Analizando {a}/{b}…',
    folderButton: 'Analizar toda a clase',
    folderTip: 'Abre o cartafol da tarefa en Drive. Despois, fai clic na icona de Traces e a análise comezará soa.',
    folderOpened: 'Agora fai clic na icona de Traces',
  },
  pt: {
    analyzing: 'A analisar',
    noData: 'Traces: sem dados',
    failed: 'Não foi possível analisar',
    chipSheet: '{d} · {n} ses.',
    chipText: '{d} · {p} % escrito',
    tooltip: '{a}: {d} de trabalho ativo em {s} ({days}). {p} % escrito passo a passo · {b} % colado.',
    sessions: ['sessão', 'sessões'],
    days: ['dia', 'dias'],
    button: 'Analisar a turma toda ({n})',
    progress: 'A analisar {a}/{b}…',
    folderButton: 'Analisar a turma toda',
    folderTip: 'Abre a pasta da tarefa no Drive. Depois, clique no ícone do Traces e a análise começa sozinha.',
    folderOpened: 'Agora clique no ícone do Traces',
  },
  fr: {
    analyzing: 'Analyse en cours',
    noData: 'Traces : aucune donnée',
    failed: 'Analyse impossible',
    chipSheet: '{d} · {n} sess.',
    chipText: '{d} · {p} % écrit',
    tooltip: '{a} : {d} de travail actif en {s} ({days}). {p} % écrit pas à pas · {b} % collé.',
    sessions: ['session', 'sessions'],
    days: ['jour', 'jours'],
    button: 'Analyser toute la classe ({n})',
    progress: 'Analyse {a}/{b}…',
    folderButton: 'Analyser toute la classe',
    folderTip: 'Ouvre le dossier du devoir dans Drive. Cliquez ensuite sur l’icône de Traces et l’analyse démarre toute seule.',
    folderOpened: 'Cliquez maintenant sur l’icône de Traces',
  },
};

let uiLang: UiLang = pickLang();
try {
  chrome.storage.local.get('traces_settings_v1', (res) => {
    uiLang = pickLang(res?.traces_settings_v1?.lang);
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.traces_settings_v1) uiLang = pickLang(changes.traces_settings_v1.newValue?.lang);
  });
} catch {
  // Context invalidat
}

function tx(key: Exclude<keyof ClassroomTexts, 'sessions' | 'days'>, params: Record<string, string | number> = {}): string {
  return TEXTS[uiLang][key]
    .replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m))
    .replace(/ %/g, '\u00A0%');
}

function plural(key: 'sessions' | 'days', n: number): string {
  const [one, other] = TEXTS[uiLang][key];
  return `${n} ${(uiLang === 'fr' ? n <= 1 : n === 1) ? one : other}`;
}

const KINDS: Record<string, LinkItem['kind']> = {
  document: 'document',
  presentation: 'presentation',
  spreadsheets: 'spreadsheet',
};

function injectStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    #${CLASS_BTN_ID} {
      position: fixed; right: 24px; bottom: 24px; z-index: 2147483000;
      display: inline-flex; align-items: center; gap: 10px;
      height: 48px; padding: 0 20px 0 8px; border-radius: 24px;
      border: 0; background: #0284C7; color: #FFFFFF;
      font: 600 15px/1 'Google Sans', Roboto, Arial, sans-serif; cursor: pointer;
      box-shadow: 0 8px 24px rgba(2, 132, 199, 0.35), 0 2px 6px rgba(15, 23, 42, 0.18);
      animation: traces-cr-in .45s ease-out both;
    }
    #${CLASS_BTN_ID} img { width: 32px; height: 32px; padding: 4px; border-radius: 50%; background: #FFFFFF; box-sizing: border-box; }
    #${CLASS_BTN_ID}:hover { background: #0369A1; }
    #${CLASS_BTN_ID}:focus-visible { outline: 3px solid #7DD3FC; outline-offset: 2px; }
    #${CLASS_BTN_ID}[disabled] { opacity: .8; cursor: progress; }
    @keyframes traces-cr-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { #${CLASS_BTN_ID} { animation: none; } }
    .${CHIP_CLASS} {
      display: inline-flex; align-items: center; gap: 4px; margin: 2px 0 2px 6px;
      padding: 2px 8px; border-radius: 10px; vertical-align: middle;
      font: 600 11.5px/1.4 'Google Sans', Roboto, Arial, sans-serif; white-space: nowrap;
      background: #F1F5F9; color: #334155; border: 1px solid #E2E8F0;
    }
    .${CHIP_CLASS}[data-tone="ok"] { background: #ECFDF5; color: #065F46; border-color: #A7F3D0; }
    .${CHIP_CLASS}[data-tone="mix"] { background: #FFFBEB; color: #92400E; border-color: #FDE68A; }
    .${CHIP_CLASS}[data-tone="bulk"] { background: #FEF2F2; color: #991B1B; border-color: #FECACA; }
    .${CHIP_CLASS}[data-tone="wait"] { color: #64748B; }
  `;
  (document.head || document.documentElement).appendChild(style);
}

function parseLink(href: string): LinkItem | null {
  const m = href.match(DOC_LINK_RE);
  if (!m) return null;
  return { url: m[0], kind: KINDS[m[1]], userPrefix: m[2] || '', docId: m[3] };
}

/** Enllaços a fitxers de Google visibles a la pàgina, agrupats per fitxer. */
function collectDocLinks(): Map<string, { item: LinkItem; anchors: HTMLAnchorElement[] }> {
  const found = new Map<string, { item: LinkItem; anchors: HTMLAnchorElement[] }>();
  document.querySelectorAll<HTMLAnchorElement>('a[href*="docs.google.com/"]').forEach((a) => {
    const item = parseLink(a.href);
    if (!item) return;
    const entry = found.get(item.docId) ?? { item, anchors: [] };
    entry.anchors.push(a);
    found.set(item.docId, entry);
  });
  return found;
}

function formatDuration(seconds: number): string {
  const min = Math.round(seconds / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const rest = min % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

function setChip(docId: string, state: { summary?: ChipSummary; error?: string; waiting?: boolean }): void {
  const links = collectDocLinks().get(docId);
  if (!links) return;
  const anchor = links.anchors[links.anchors.length - 1];
  let chip = anchor.parentElement?.querySelector<HTMLSpanElement>(`.${CHIP_CLASS}[data-doc="${docId}"]`) ?? null;
  if (!chip) {
    chip = document.createElement('span');
    chip.className = CHIP_CLASS;
    chip.dataset.doc = docId;
    anchor.insertAdjacentElement('afterend', chip);
  }
  if (state.waiting) {
    chip.dataset.tone = 'wait';
    chip.textContent = 'Traces…';
    chip.title = tx('analyzing');
    return;
  }
  if (state.error || !state.summary) {
    chip.dataset.tone = 'wait';
    chip.textContent = tx('noData');
    chip.title = state.error || tx('failed');
    return;
  }
  const s = state.summary;
  chip.dataset.tone = s.bulkPct >= 55 ? 'bulk' : s.bulkPct >= 20 ? 'mix' : 'ok';
  chip.textContent =
    s.kind === 'spreadsheet'
      ? tx('chipSheet', { d: formatDuration(s.activeSeconds), n: s.sessions })
      : tx('chipText', { d: formatDuration(s.activeSeconds), p: s.progressivePct });
  chip.title = tx('tooltip', {
    a: s.mainAuthor,
    d: formatDuration(s.activeSeconds),
    s: plural('sessions', s.sessions),
    days: plural('days', s.days),
    p: s.progressivePct,
    b: s.bulkPct,
  });
}

/* ───────── Data de lliurament ───────── */

const DUE_LINE_RE =
  /(data de venciment|venciment|venç|data de lliurament|data límit|fecha de entrega|fecha límite|vence|due date|due|data di consegna|scadenza|scade|date limite|date d’échéance|date d'échéance|échéance|à rendre|data de entrega|prazo|data limite|vencimento|data límite|entregatze-data|epemuga|muga-eguna)\s*:?\s*([^\n]{3,40})/i;

let lastDueSignature = '';

function captureDueDate(): void {
  const text = document.body?.innerText || '';
  const m = text.match(DUE_LINE_RE);
  if (!m) return;
  const dueText = `${m[1]} ${m[2]}`.trim();
  const docIds = new Set<string>();
  collectDocLinks().forEach((_v, id) => docIds.add(id));
  document.querySelectorAll<HTMLIFrameElement>('iframe[src*="docs.google.com/"]').forEach((f) => {
    const item = parseLink(f.src);
    if (item) docIds.add(item.docId);
  });
  if (docIds.size === 0) return;
  const signature = `${dueText}|${Array.from(docIds).sort().join(',')}`;
  if (signature === lastDueSignature) return;
  lastDueSignature = signature;
  try {
    chrome.storage.local.get(DUE_KEY, (res) => {
      const map = (res?.[DUE_KEY] as Record<string, { text: string; at: number }>) ?? {};
      const now = Date.now();
      docIds.forEach((id) => {
        map[id] = { text: dueText, at: now };
      });
      // Conserva només les 800 entrades més recents
      const entries = Object.entries(map).sort((a, b) => b[1].at - a[1].at).slice(0, 800);
      chrome.storage.local.set({ [DUE_KEY]: Object.fromEntries(entries) });
    });
  } catch {
    // Context invalidat (extensió actualitzada): s'ignora
  }
}

/* ───────── Comentari privat ───────── */

function findPrivateCommentField(): HTMLElement | null {
  const re =
    /comentari privat|comentaris privats|private comment|comentario privado|comentarios privados|commento privato|commenti privati|commentaire privé|commentaires privés|comentário privado|comentários privados|comentário particular|comentarios particulares|iruzkin pribatu/i;
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>('textarea, [contenteditable="true"], [role="textbox"]')
  );
  const labelled = candidates.find((el) =>
    re.test(
      `${el.getAttribute('aria-label') || ''} ${el.getAttribute('placeholder') || ''} ${
        el.getAttribute('data-placeholder') || ''
      }`
    )
  );
  if (labelled) return labelled;
  // Si no té etiqueta, busca el camp dins de la secció «Comentaris privats»
  for (const el of candidates) {
    let node: HTMLElement | null = el;
    for (let i = 0; i < 6 && node; i++) {
      node = node.parentElement;
      if (node && re.test((node.innerText || '').slice(0, 120))) return el;
    }
  }
  return null;
}

function fillPrivateComment(text: string): boolean {
  const field = findPrivateCommentField();
  if (!field) return false;
  field.scrollIntoView({ block: 'center' });
  field.focus();
  if (field instanceof HTMLTextAreaElement) {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
    const value = field.value ? `${field.value}\n${text}` : text;
    setter?.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  } else {
    document.execCommand('insertText', false, text);
  }
  return true;
}

/* ───────── Curs i tasca de la pàgina ───────── */

/** Identificadors de curs i tasca de l'adreça de Classroom (p. ex. /c/CURS/a/TASCA/...). */
function readClassroomContext(): { courseId?: string; courseName?: string; taskId?: string; taskTitle?: string } {
  const path = window.location.pathname;
  const m = path.match(/\/c\/([\w-]{3,64})(?:\/a\/([\w-]{3,64}))?/) || path.match(/\/g\/t[a-z]\/([\w-]{3,64})\/([\w-]{3,64})/);
  if (!m) return {};
  const courseId = m[1];
  const taskId = m[2];
  // Nom del curs: l'enllaç al curs (menú lateral o capçalera) que porta text
  let courseName = '';
  document.querySelectorAll<HTMLAnchorElement>(`a[href*="/c/${courseId}"]`).forEach((a) => {
    if (courseName || /\/a\//.test(a.getAttribute('href') || '')) return;
    const text = (a.innerText || a.textContent || '').split('\n').map((l) => l.trim()).find((l) => l.length > 1);
    if (text && text.length <= 80) courseName = text;
  });
  // El títol de la pestanya és el del curs, o el de la tasca si som dins d'una tasca
  const title = document.title.replace(/\s*[-–|]\s*(?:Google\s+)?Classroom\s*$/i, '').trim();
  const usableTitle = title && !/^(?:google\s+)?classroom$/i.test(title) && title.length <= 80 ? title : '';
  if (!courseName && !taskId && usableTitle) courseName = usableTitle;
  const taskTitle = taskId && usableTitle ? usableTitle : undefined;
  return { courseId, courseName: courseName || undefined, taskId, taskTitle };
}

/** Alumnes amb fitxers lliurats a «Treball de l'alumne» (enllaços a l'eina de correcció). */
function countSubmissions(): number {
  const ids = new Set<string>();
  document.querySelectorAll<HTMLAnchorElement>('a[href*="/student/"][href$="/tg"]').forEach((a) => {
    const m = (a.getAttribute('href') || '').match(/\/student\/([\w-]+)\/tg$/);
    if (m) ids.add(m[1]);
  });
  return ids.size;
}

/** Carpeta de Drive de la tasca («Obre la carpeta de tasques»), a les pàgines d'una tasca. */
function findTaskFolderUrl(): string | null {
  if (!/\/a\/[\w-]+/.test(window.location.pathname)) return null;
  const a = document.querySelector<HTMLAnchorElement>('a[href*="drive.google.com/drive/"][href*="/folders/"]');
  return a ? a.href : null;
}

/* ───────── Botó «Analitza la classe» ───────── */

let analyzing = false;

function updateClassButton(): void {
  const links = collectDocLinks();
  // A «Treball de l'alumne», Classroom no enllaça els documents: es fa servir la carpeta de la tasca
  const folderUrl = links.size < 2 ? findTaskFolderUrl() : null;
  let btn = document.getElementById(CLASS_BTN_ID) as HTMLButtonElement | null;
  if (links.size < 2 && !folderUrl) {
    btn?.remove();
    return;
  }
  if (!btn) {
    injectStyles();
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = CLASS_BTN_ID;
    btn.addEventListener('click', () => {
      if (btn?.dataset.mode === 'folder') startFolderAnalysis();
      else startClassAnalysis();
    });
    document.body.appendChild(btn);
  }
  const mode = folderUrl ? 'folder' : 'links';
  const subs = folderUrl ? countSubmissions() : 0;
  const label = folderUrl
    ? folderOpened
      ? tx('folderOpened')
      : subs > 1
        ? tx('button', { n: subs })
        : tx('folderButton')
    : tx('button', { n: links.size });
  btn.dataset.mode = mode;
  btn.title = folderUrl ? tx('folderTip') : '';
  // Només es reescriu si canvia, per no provocar un bucle amb l'observador
  if (!analyzing && btn.querySelector('span')?.textContent !== label) {
    const iconUrl = chrome.runtime.getURL('icons/icon32.png');
    // Sense innerHTML: Classroom exigeix Trusted Types
    const img = document.createElement('img');
    img.src = iconUrl;
    img.width = 32;
    img.height = 32;
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    const span = document.createElement('span');
    span.textContent = label;
    btn.replaceChildren(img, span);
    btn.disabled = false;
  }
}

let folderOpened = false;

/** Obre la carpeta de la tasca; en clicar la icona de Traces allà, l'anàlisi comença sola. */
function startFolderAnalysis(): void {
  const url = findTaskFolderUrl();
  if (!url) return;
  folderOpened = true;
  updateClassButton();
  chrome.runtime.sendMessage({ type: 'TRACES_BG_OPEN_TASK_FOLDER', url, context: readClassroomContext() }).catch(() => {
    window.open(url, '_blank', 'noopener');
  });
}

function startClassAnalysis(): void {
  if (analyzing) return;
  const links = collectDocLinks();
  if (links.size === 0) return;
  analyzing = true;
  const btn = document.getElementById(CLASS_BTN_ID) as HTMLButtonElement | null;
  if (btn) {
    btn.disabled = true;
    btn.querySelector('span')!.textContent = tx('progress', { a: 0, b: links.size });
  }
  links.forEach((_v, id) => setChip(id, { waiting: true }));
  chrome.runtime
    .sendMessage({
      type: 'TRACES_BG_ANALYZE_LINKS',
      items: Array.from(links.values()).map((l) => l.item),
      context: readClassroomContext(),
    })
    .catch(() => {
      analyzing = false;
      updateClassButton();
    });
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'TRACES_CLASS_PROGRESS') {
    setChip(msg.docId, { summary: msg.summary, error: msg.error });
    const btn = document.getElementById(CLASS_BTN_ID) as HTMLButtonElement | null;
    const label = btn?.querySelector('span');
    if (label) label.textContent = tx('progress', { a: msg.done, b: msg.total });
    if (msg.done >= msg.total) {
      analyzing = false;
      updateClassButton();
    }
    return false;
  }
  // El panell de Traces demana d'analitzar tota la classe
  if (msg?.type === 'TRACES_START_CLASS' && window === window.top) {
    if (collectDocLinks().size >= 2) {
      startClassAnalysis();
      sendResponse({ ok: true, mode: 'links' });
    } else if (findTaskFolderUrl()) {
      startFolderAnalysis();
      sendResponse({ ok: true, mode: 'folder' });
    } else {
      sendResponse({ ok: false });
    }
    return false;
  }
  if (msg?.type === 'TRACES_FILL_PRIVATE_COMMENT' && window === window.top) {
    sendResponse({ ok: fillPrivateComment(String(msg.text || '')) });
    return true;
  }
  return false;
});

let scheduled = 0;
function scheduleScan(): void {
  if (scheduled) return;
  scheduled = window.setTimeout(() => {
    scheduled = 0;
    updateClassButton();
    captureDueDate();
  }, 700);
}

if (window === window.top) {
  scheduleScan();
  new MutationObserver(scheduleScan).observe(document.documentElement, { childList: true, subtree: true });
}
