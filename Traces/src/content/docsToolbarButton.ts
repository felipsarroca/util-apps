// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Content script lleuger per a Google Docs, Presentacions i Sheets:
 * - NO llegeix ni analitza cap dada del fitxer en segon pla.
 * - Afegeix un botó integrat «Traces» a la barra superior.
 * - En fer-hi clic, desplega un panell lateral ample (480 px per defecte, ampliable a 660 px
 *   o redimensionable arrossegant la vora). Si hi ha prou espai, el fitxer s'estreny per
 *   fer-hi lloc en lloc de quedar tapat.
 */

const BUTTON_ID = 'traces-gdocs-toolbar-btn';
const DRAWER_ID = 'traces-gdocs-drawer-root';
const STYLE_ID = 'traces-gdocs-injected-styles';
const PUSH_STYLE_ID = 'traces-gdocs-push-styles';
const WIDTH_STORAGE_KEY = 'traces_drawer_width_v1';
const SETTINGS_STORAGE_KEY = 'traces_settings_v1';
/** Amplada mínima de finestra perquè valgui la pena estrènyer el fitxer. */
const MIN_WINDOW_FOR_PUSH = 1000;

const DEFAULT_WIDTH = 480;
const WIDE_WIDTH = 660;
const MIN_WIDTH = 360;
const MAX_WIDTH = 780;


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

const LABELS: Record<UiLang, { button: string; drawer: string; handle: string }> = {
  ca: {
    button: 'Analitza com s’ha elaborat aquest fitxer amb Traces',
    drawer: 'Panell lateral de Traces',
    handle: 'Arrossega per ajustar l’amplada del panell',
  },
  es: {
    button: 'Analiza con Traces cómo se ha elaborado este archivo',
    drawer: 'Panel lateral de Traces',
    handle: 'Arrastra para ajustar el ancho del panel',
  },
  en: {
    button: 'Analyse with Traces how this file was written',
    drawer: 'Traces side panel',
    handle: 'Drag to adjust the panel width',
  },
  it: {
    button: 'Analizza con Traces come è stato elaborato questo file',
    drawer: 'Pannello laterale di Traces',
    handle: 'Trascina per regolare la larghezza del pannello',
  },
  eu: {
    button: 'Aztertu Traces-ekin nola egin den fitxategi hau',
    drawer: 'Traces-en alboko panela',
    handle: 'Arrastatu panelaren zabalera doitzeko',
  },
  gl: {
    button: 'Analiza con Traces como se elaborou este ficheiro',
    drawer: 'Panel lateral de Traces',
    handle: 'Arrastra para axustar a largura do panel',
  },
  pt: {
    button: 'Analisar com o Traces como este ficheiro foi elaborado',
    drawer: 'Painel lateral do Traces',
    handle: 'Arraste para ajustar a largura do painel',
  },
  fr: {
    button: 'Analyser avec Traces comment ce fichier a été élaboré',
    drawer: 'Panneau latéral de Traces',
    handle: 'Faites glisser pour ajuster la largeur du panneau',
  },
};

let uiLang: UiLang = pickLang();

/** Aplica l'idioma als elements que ja s'han afegit a la pàgina. */
function applyLabels(): void {
  const L = LABELS[uiLang];
  const btn = document.getElementById(BUTTON_ID);
  if (btn) btn.title = L.button;
  const drawer = document.getElementById(DRAWER_ID);
  if (drawer) {
    drawer.setAttribute('aria-label', L.drawer);
    const handle = drawer.querySelector<HTMLElement>('.traces-resize-handle');
    if (handle) handle.title = L.handle;
  }
}

let drawerWidth = DEFAULT_WIDTH;
let isExpandedWide = false;
let pushDocument = true;

function isRealDocEditorFrame(): boolean {
  if (!/\/(?:document|presentation|spreadsheets)\/(?:u\/\d+\/)?d\/[a-zA-Z0-9_-]+/.test(location.pathname)) {
    return false;
  }
  // Evita injectar en iframes interns ocults de Google Docs (com sandbox d'impressió o xat)
  if (window.innerWidth < 300 || window.innerHeight < 200) {
    return false;
  }
  return true;
}

function injectStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    #${BUTTON_ID} {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 34px;
      padding: 0 13px 0 10px;
      margin-right: 8px;
      border-radius: 999px;
      border: 1px solid #bae6fd;
      background: #f0f9ff;
      color: #0f172a;
      font-family: 'Google Sans', Roboto, system-ui, sans-serif;
      font-size: 13.5px;
      font-weight: 600;
      line-height: 1;
      cursor: pointer;
      user-select: none;
      vertical-align: middle;
      transition: background 0.15s, border-color 0.15s, color 0.15s, box-shadow 0.15s;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
      z-index: 999;
    }
    #${BUTTON_ID}:hover {
      background: #e0f2fe;
      border-color: #7dd3fc;
    }
    #${BUTTON_ID}.traces-btn-active {
      background: #1e293b;
      border-color: #1e293b;
      color: #ffffff;
    }
    #${BUTTON_ID}.traces-btn-floating {
      position: fixed;
      bottom: 18px;
      right: 18px;
      z-index: 2147483645;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.18);
    }
    #${BUTTON_ID} .traces-btn-badge {
      width: 20px;
      height: 20px;
      display: block;
      flex-shrink: 0;
    }
    #${DRAWER_ID} {
      position: fixed;
      top: 0;
      right: 0;
      bottom: 0;
      width: ${DEFAULT_WIDTH}px;
      max-width: 92vw;
      background: #f4f6fb;
      border-left: 1px solid #cbd5e1;
      box-shadow: -10px 0 28px rgba(15, 23, 42, 0.14);
      z-index: 2147483646;
      display: none;
      flex-direction: column;
    }
    #${DRAWER_ID}.traces-drawer-open {
      display: flex;
    }
    #${DRAWER_ID} .traces-resize-handle {
      position: absolute;
      top: 0;
      left: -4px;
      bottom: 0;
      width: 8px;
      cursor: ew-resize;
      z-index: 2;
    }
    #${DRAWER_ID} .traces-resize-handle::after {
      content: '';
      position: absolute;
      top: 50%;
      left: 3px;
      transform: translateY(-50%);
      width: 2px;
      height: 36px;
      border-radius: 2px;
      background: #94a3b8;
      opacity: 0;
      transition: opacity 0.15s;
    }
    #${DRAWER_ID} .traces-resize-handle:hover::after {
      opacity: 0.85;
    }
    #${DRAWER_ID} iframe {
      width: 100%;
      height: 100%;
      border: none;
      background: #f4f6fb;
      display: block;
    }
  `;
  (document.head || document.documentElement).appendChild(style);
}

function loadSavedWidth(): void {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      chrome.storage.local.get(WIDTH_STORAGE_KEY, (res) => {
        const w = Number(res?.[WIDTH_STORAGE_KEY]);
        if (Number.isFinite(w) && w >= MIN_WIDTH && w <= MAX_WIDTH) {
          drawerWidth = w;
          const drawer = document.getElementById(DRAWER_ID);
          if (drawer) drawer.style.width = `${drawerWidth}px`;
        }
      });
    }
  } catch {
    // Ignora si el context s'ha invalidat
  }
}

function saveWidth(w: number): void {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      void chrome.storage.local.set({ [WIDTH_STORAGE_KEY]: Math.round(w) });
    }
  } catch {
    // Ignora
  }
}

function loadPushSetting(): void {
  try {
    chrome.storage?.local?.get(SETTINGS_STORAGE_KEY, (res) => {
      const v = res?.[SETTINGS_STORAGE_KEY]?.pushDocument;
      if (typeof v === 'boolean') pushDocument = v;
      uiLang = pickLang(res?.[SETTINGS_STORAGE_KEY]?.lang);
      applyLabels();
    });
  } catch {
    // Ignora si el context s'ha invalidat
  }
}

/** Estreny el fitxer perquè el panell no en tapi el contingut (Google el redistribueix sol). */
function applyPush(open: boolean): void {
  let style = document.getElementById(PUSH_STYLE_ID) as HTMLStyleElement | null;
  const shouldPush = open && pushDocument && window.innerWidth >= MIN_WINDOW_FOR_PUSH;
  if (!shouldPush) {
    if (style) {
      style.remove();
      window.dispatchEvent(new Event('resize'));
    }
    return;
  }
  if (!style) {
    style = document.createElement('style');
    style.id = PUSH_STYLE_ID;
    (document.head || document.documentElement).appendChild(style);
  }
  style.textContent = `html { width: calc(100% - ${Math.round(drawerWidth)}px) !important; overflow-x: hidden !important; }`;
  window.dispatchEvent(new Event('resize'));
}

function isDrawerOpen(): boolean {
  return Boolean(document.getElementById(DRAWER_ID)?.classList.contains('traces-drawer-open'));
}

function ensureDrawer(): HTMLElement {
  let drawer = document.getElementById(DRAWER_ID);
  if (drawer) return drawer;

  drawer = document.createElement('aside');
  drawer.id = DRAWER_ID;
  drawer.setAttribute('aria-label', LABELS[uiLang].drawer);
  drawer.style.width = `${drawerWidth}px`;

  const handle = document.createElement('div');
  handle.className = 'traces-resize-handle';
  handle.title = LABELS[uiLang].handle;

  const iframe = document.createElement('iframe');
  iframe.src = chrome.runtime.getURL('sidepanel.html?embedded=1');
  iframe.allow = 'clipboard-write';

  // Drag-to-resize logic
  let dragging = false;
  handle.addEventListener('mousedown', (ev) => {
    ev.preventDefault();
    dragging = true;
    iframe.style.pointerEvents = 'none';

    const onMove = (moveEv: MouseEvent) => {
      if (!dragging || !drawer) return;
      const nextW = Math.max(
        MIN_WIDTH,
        Math.min(MAX_WIDTH, window.innerWidth - moveEv.clientX)
      );
      drawerWidth = nextW;
      drawer.style.width = `${nextW}px`;
      applyPush(true);
    };

    const onUp = () => {
      dragging = false;
      iframe.style.pointerEvents = '';
      saveWidth(drawerWidth);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  });

  drawer.appendChild(handle);
  drawer.appendChild(iframe);
  document.body.appendChild(drawer);
  return drawer;
}

function setDrawerOpen(open: boolean): void {
  const btn = document.getElementById(BUTTON_ID);
  if (!open) {
    const existing = document.getElementById(DRAWER_ID);
    if (existing) existing.classList.remove('traces-drawer-open');
    if (btn) btn.classList.remove('traces-btn-active');
    applyPush(false);
    return;
  }

  const drawer = ensureDrawer();
  const wasClosed = !drawer.classList.contains('traces-drawer-open');
  drawer.classList.add('traces-drawer-open');
  if (btn) btn.classList.add('traces-btn-active');
  applyPush(true);

  // Quan es torna a obrir, demana a l'iframe que refresqui si cal
  if (wasClosed) {
    const iframe = drawer.querySelector('iframe');
    iframe?.contentWindow?.postMessage({ type: 'TRACES_REFRESH_REQUEST' }, '*');
  }
}

function toggleDrawer(): void {
  const existing = document.getElementById(DRAWER_ID);
  const isOpen = Boolean(existing?.classList.contains('traces-drawer-open'));
  setDrawerOpen(!isOpen);
}

function createToolbarButton(): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = BUTTON_ID;
  btn.title = LABELS[uiLang].button;
  const iconUrl = chrome.runtime.getURL('icons/icon32.png');
  btn.innerHTML = `
    <img class="traces-btn-badge" src="${iconUrl}" width="20" height="20" alt="" aria-hidden="true" />
    <span>Traces</span>
  `;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleDrawer();
  });
  return btn;
}

function mountToolbarButton(): void {
  if (!isRealDocEditorFrame()) return;
  if (document.getElementById(BUTTON_ID)) return;

  injectStyles();
  loadSavedWidth();
  loadPushSetting();

  const btn = createToolbarButton();
  const shareContainer =
    document.querySelector('.docs-titlebar-buttons') ||
    document.getElementById('docs-titlebar-share-client-button')?.parentElement;

  if (shareContainer) {
    shareContainer.insertBefore(btn, shareContainer.firstChild);
  } else if (document.body) {
    btn.classList.add('traces-btn-floating');
    document.body.appendChild(btn);
  }
}

// Escolta missatges des de l'iframe de Traces (tancar o eixamplar) i des de la icona d'extensió
window.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  // Només s'accepten ordres del panell de Traces incrustat
  const frame = document.querySelector(`#${DRAWER_ID} iframe`) as HTMLIFrameElement | null;
  if (!frame || event.source !== frame.contentWindow) return;

  if (data.type === 'TRACES_CLOSE_DRAWER') {
    setDrawerOpen(false);
  } else if (data.type === 'TRACES_TOGGLE_WIDTH') {
    const drawer = document.getElementById(DRAWER_ID);
    if (!drawer) return;
    isExpandedWide = !isExpandedWide;
    drawerWidth = isExpandedWide ? WIDE_WIDTH : DEFAULT_WIDTH;
    drawer.style.width = `${drawerWidth}px`;
    saveWidth(drawerWidth);
    applyPush(true);
  } else if (data.type === 'TRACES_SET_PUSH') {
    pushDocument = Boolean(data.value);
    applyPush(isDrawerOpen());
  }
});

window.addEventListener('resize', () => {
  // Si la finestra canvia de mida, decideix de nou si cal estrènyer el fitxer (sense bucles)
  if (!isDrawerOpen()) return;
  const should = pushDocument && window.innerWidth >= MIN_WINDOW_FOR_PUSH;
  if (should !== Boolean(document.getElementById(PUSH_STYLE_ID))) applyPush(true);
});

// Si es canvia l'idioma a les opcions de Traces, s'aplica de seguida
try {
  chrome.storage?.onChanged?.addListener((changes, area) => {
    if (area !== 'local' || !changes[SETTINGS_STORAGE_KEY]) return;
    uiLang = pickLang(changes[SETTINGS_STORAGE_KEY].newValue?.lang);
    applyLabels();
  });
} catch {
  // Ignora si el context s'ha invalidat
}

if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === 'TRACES_TOGGLE_IN_PAGE_DRAWER') {
      if (isRealDocEditorFrame()) {
        mountToolbarButton();
        toggleDrawer();
        sendResponse({ handled: true });
        return true;
      }
    }
    return false;
  });
}

function init(): void {
  if (!isRealDocEditorFrame()) return;
  mountToolbarButton();

  // Observador lleuger per si Google Docs reconstrueix la barra superior en acabar de carregar
  const observer = new MutationObserver(() => {
    const existing = document.getElementById(BUTTON_ID);
    if (!existing) {
      mountToolbarButton();
    } else if (existing.classList.contains('traces-btn-floating')) {
      const shareContainer = document.querySelector('.docs-titlebar-buttons');
      if (shareContainer) {
        existing.classList.remove('traces-btn-floating');
        shareContainer.insertBefore(existing, shareContainer.firstChild);
      }
    }
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
}

init();
