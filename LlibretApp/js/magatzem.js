// SPDX-License-Identifier: AGPL-3.0-or-later
// Estat de l'app: es desa al dispositiu (IndexedDB) i s'envia al Google Sheets quan hi ha connexió.
import { URL_DADES } from './config.js';
import { creaDemo } from './demo.js';

export const DEMO = new URLSearchParams(location.search).has('demo');
/** Només per a proves en local: ?servidor=http://localhost:… */
const local = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('servidor');
const SERVIDOR = local || URL_DADES;

const COL = { sessio: 'sessions', oral: 'orals', comentari: 'comentaris' };

const buit = () => ({
  config: {
    curs: '2026-2027',
    trimestres: [
      { n: 1, inici: '2026-09-07', fi: '2026-11-30' },
      { n: 2, inici: '2026-12-01', fi: '2027-04-11' },
      { n: 3, inici: '2027-04-12', fi: '2027-06-30' },
    ],
  },
  materies: [], alumnes: [], matricules: {}, altes: {}, horari: [], calendari: null, steam: {}, frases: {},
  sessions: {}, orals: {}, comentaris: {}, avisos: [], full: '',
});

export const estat = buit();
/** Dades només d'aquest dispositiu. */
export const meu = { clau: '', cua: {}, sincronitzat: 0, preferencies: { ordre: 'cognoms', criteris: {}, abast: {} } };
export const xarxa = { fase: 'quiet', error: '' };

const oients = new Set();
export const observa = (f) => { oients.add(f); return () => oients.delete(f); };
const emet = (que) => oients.forEach((f) => f(que));

// ---------- Hora (la demostració viu sempre a mig matí d'un dia lectiu) ----------

export function ara() {
  const d = new Date();
  if (!DEMO) return d;
  while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() - 1);
  d.setHours(10, 20, 0, 0);
  return d;
}

// ---------- Desament local ----------

const obreBD = () => new Promise((ok, ko) => {
  const p = indexedDB.open('llibreta', 1);
  p.onupgradeneeded = () => p.result.createObjectStore('dades');
  p.onsuccess = () => ok(p.result); p.onerror = () => ko(p.error);
});
let bd;
const operacio = (mode, f) => new Promise((ok, ko) => {
  const t = bd.transaction('dades', mode); const r = f(t.objectStore('dades'));
  t.oncomplete = () => ok(r.result); t.onerror = () => ko(t.error); t.onabort = () => ko(t.error);
});

let desant = false; let pendent = false;
async function desaLocal() {
  if (DEMO || !bd) return;
  if (desant) { pendent = true; return; }
  desant = true;
  try {
    do { pendent = false; await operacio('readwrite', (s) => s.put(structuredClone({ estat, meu }), 'tot')); } while (pendent);
  } catch (e) {
    xarxa.error = 'No puc desar en aquest dispositiu (memòria plena o navegació privada).'; emet('xarxa');
  } finally { desant = false; }
}

export async function carrega() {
  if (DEMO) { Object.assign(estat, creaDemo(ara())); meu.sincronitzat = Date.now(); return; }
  try {
    bd = await obreBD();
    const tot = await operacio('readonly', (s) => s.get('tot'));
    if (tot) { Object.assign(estat, tot.estat); Object.assign(meu, tot.meu); }
    navigator.storage?.persist?.();
  } catch { xarxa.error = 'Aquest navegador no deixa desar dades: cal connexió permanent.'; }
}

// ---------- Servidor ----------

export class ErrorServidor extends Error {}

export async function crida(accio, dades = {}) {
  if (DEMO) return { ok: true };
  if (!SERVIDOR) throw new ErrorServidor('Encara no hi ha cap servidor configurat.');
  const control = new AbortController(); const temps = setTimeout(() => control.abort(), 45000);
  let r;
  try {
    // text/plain evita la consulta prèvia de CORS, que Apps Script no contesta.
    const resp = await fetch(SERVIDOR, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', signal: control.signal,
      body: JSON.stringify({ accio, clau: meu.clau, ...dades }),
    });
    r = await resp.json();
  } finally { clearTimeout(temps); }
  if (!r.ok) {
    if (r.error === 'clau') {
      // Dispositiu desconnectat des d'un altre: no s'hi queda cap dada, tret que hi hagi canvis sense enviar.
      meu.clau = ''; if (!pendents()) Object.assign(estat, buit());
      desaLocal(); emet('desconnectat');
    }
    throw new ErrorServidor(r.missatge || 'El servidor no ha pogut fer l’operació.');
  }
  return r;
}

export const connectat = () => DEMO || !!meu.clau;
export const pendents = () => Object.keys(meu.cua).length;

function documentDe(c) {
  if (COL[c.tipus]) return estat[COL[c.tipus]][c.id] ?? null;
  if (c.tipus === 'alumne') return estat.alumnes.find((a) => a.id === c.id) ?? null;
  if (c.tipus === 'materia') return estat.materies.find((m) => m.id === c.id) ?? null;
  return estat[c.tipus]; // config, frases
}

let espera; let enCurs = null;

export function apunta(tipus, id = tipus) {
  if (DEMO) { emet('local'); return; }
  meu.cua[`${tipus}|${id}`] = { tipus, id, quan: Date.now() };
  desaLocal(); emet('local');
  clearTimeout(espera); espera = setTimeout(() => sincronitza(), 1500);
}

/** Desa un document (sessio, oral o comentari). Amb doc = null, l'esborra. */
export function desa(tipus, id, doc) {
  const col = estat[COL[tipus]];
  if (doc) col[id] = { ...doc, modificat: Date.now() }; else delete col[id];
  apunta(tipus, id);
}

function aplica(dades) {
  const cua = Object.values(meu.cua);
  for (const [tipus, col] of Object.entries(COL)) {
    const nou = dades[col] || {};
    // El que encara no s'ha enviat mana sobre el que arriba.
    for (const c of cua) if (c.tipus === tipus) { if (estat[col][c.id]) nou[c.id] = estat[col][c.id]; else delete nou[c.id]; }
    estat[col] = nou;
  }
  const bloquejat = new Set(cua.map((c) => c.tipus));
  for (const k of ['materies', 'alumnes', 'matricules', 'altes', 'horari', 'calendari', 'steam', 'avisos', 'full']) {
    if ((k === 'alumnes' && bloquejat.has('alumne')) || (k === 'materies' && bloquejat.has('materia'))) continue;
    if (dades[k] !== undefined) estat[k] = dades[k];
  }
  if (!bloquejat.has('frases') && dades.frases) estat.frases = dades.frases;
  if (!bloquejat.has('config') && dades.config) estat.config = { ...estat.config, ...dades.config };
}

async function enviaCua() {
  while (pendents()) {
    const lot = Object.entries(meu.cua).slice(0, 25);
    const r = await crida('desa', { canvis: lot.map(([, c]) => ({ tipus: c.tipus, id: c.id, quan: c.quan, doc: documentDe(c) })) });
    // Si mentrestant s'ha tornat a tocar, continua pendent.
    for (const [clau, c] of lot) if (meu.cua[clau]?.quan === c.quan) delete meu.cua[clau];
    for (const x of r.guanyen || []) {
      if (meu.cua[`${x.tipus}|${x.id}`]) continue;
      if (x.doc) estat[COL[x.tipus]][x.id] = x.doc;
    }
    await desaLocal();
  }
}

/** Envia el que hi ha pendent i, si cal, torna a llegir-ho tot. */
export function sincronitza({ llegeix = false } = {}) {
  if (DEMO || !meu.clau) return Promise.resolve(false);
  if (enCurs) return enCurs.then(() => (pendents() || llegeix ? sincronitza({ llegeix }) : true));
  enCurs = (async () => {
    xarxa.fase = 'treballant'; emet('xarxa');
    try {
      await enviaCua();
      if (llegeix) { aplica((await crida('tot')).dades); meu.sincronitzat = Date.now(); await desaLocal(); emet('remot'); }
      xarxa.fase = 'quiet'; xarxa.error = '';
      return true;
    } catch (e) {
      const servidor = e instanceof ErrorServidor;
      xarxa.fase = servidor ? 'error' : 'fora'; xarxa.error = servidor ? e.message : '';
      if (meu.clau) { clearTimeout(espera); espera = setTimeout(() => sincronitza(), 60000); }
      return false;
    } finally { enCurs = null; emet('xarxa'); }
  })();
  return enCurs;
}

export async function connecta(codi) {
  const dispositiu = /Android|iPhone|iPad/i.test(navigator.userAgent) ? (navigator.userAgent.match(/Android|iPhone|iPad/i)[0]) : (navigator.userAgent.match(/Windows|Mac OS|CrOS|Linux/)?.[0] || 'Ordinador');
  const r = await crida('connecta', { codi: codi.toUpperCase().replace(/[^A-Z0-9]/g, ''), dispositiu });
  meu.clau = r.clau; await desaLocal();
  return sincronitza({ llegeix: true });
}

export async function desconnecta() {
  try { await crida('surt'); } catch { /* sense connexió, s'esborra igualment del dispositiu */ }
  Object.assign(estat, buit()); meu.clau = ''; meu.cua = {}; meu.sincronitzat = 0;
  if (bd) await operacio('readwrite', (s) => s.delete('tot'));
}

export function prefereix(clau, valor) { meu.preferencies[clau] = valor; desaLocal(); }

export function engega() {
  addEventListener('online', () => sincronitza({ llegeix: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { if (pendents()) sincronitza(); } else if (Date.now() - meu.sincronitzat > 120000) sincronitza({ llegeix: true });
  });
  sincronitza({ llegeix: true });
}
