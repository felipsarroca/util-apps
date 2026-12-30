/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Els sociogrames es desen només en aquest navegador (localStorage). */
import { apuntaTrets, fusiona } from './domini.js';
import { posaEnLlengua } from './plantilles.js';
import { tr } from './idioma.js';

const PRE = 'sociograma:';
const memoria = new Map();
/* L'última versió desada que coneix cada sociograma obert en aquesta pestanya: { text, net }, tal com és desada i tal com
   es va obrir. Amb això se sap què ha canviat aquí i què ha canviat una altra pestanya. */
const bases = new WeakMap();
/* L'últim que aquesta pestanya ha desat de cada sociograma: { text, soc }. */
const escrits = new Map();
let permet = true;
let ple = false;

/* N'hi ha prou de poder-hi llegir: si és ple, no s'hi pot escriure, però el que ja hi ha s'ha de veure. */
try { localStorage.getItem(PRE); } catch { permet = false; }

export const esDesa = () => permet;
/* L'últim cop que s'ha volgut desar, no hi cabia. */
export const esPle = () => ple;
export const senseLloc = () => tr('El navegador no pot desar més dades. Desa’n una còpia i esborra sociogrames antics.');

const textDe = (clau) => (permet ? localStorage.getItem(clau) : memoria.get(clau)) || null;

function llegeix(clau) {
  const text = textDe(clau);
  if (!text) return null;
  try {
    const soc = JSON.parse(text);
    posaEnLlengua(soc);
    bases.set(soc, { text, net: JSON.stringify(soc) });
    return soc;
  } catch { return null; }
}

export function obre(id) {
  return llegeix(PRE + id);
}

/* Hi afegeix el que ha desat una altra pestanya des de l'última vegada. Retorna false si ja no hi és. */
export function posaAlDia(soc) {
  const text = textDe(PRE + soc.id);
  if (!text) return false;
  const base = bases.get(soc);
  const desat = base && base.text !== text && llegeix(PRE + soc.id);
  if (!desat) return true;
  const [aqui, alla] = [soc, desat].map(s => s.copia ?? 0);
  if (alla > aqui) {
    /* A l'altra pestanya s'hi ha obert una còpia al damunt: val la còpia, sencera. */
    Object.keys(soc).forEach(k => delete soc[k]);
    Object.assign(soc, desat);
    bases.set(soc, bases.get(desat));
  } else if (alla < aqui) {
    /* S'ha obert aquí, i l'altra pestanya ha desat sense haver-la vist. */
    escriu(soc);
  } else {
    const falta = fusiona(soc, JSON.parse(base.net), desat);
    bases.set(soc, bases.get(desat));
    if (falta) escriu(soc);
  }
  return true;
}

/* Retorna false si no s'ha pogut desar: perquè no hi cap (esPle) o perquè una altra pestanya l'ha esborrat. */
export function desa(soc) {
  ple = false;
  const hiEs = posaAlDia(soc);
  const nou = !bases.has(soc);
  if (!hiEs && !nou) return false;
  /* Una còpia que ocupa el lloc d'un sociograma que ja hi era. */
  if (hiEs && nou) soc.copia = Date.now();
  return escriu(soc);
}

function escriu(soc) {
  const base = bases.get(soc);
  if (base) apuntaTrets(soc, JSON.parse(base.net));
  soc.modificat = new Date().toISOString();
  const text = JSON.stringify(soc);
  try {
    if (permet) localStorage.setItem(PRE + soc.id, text); else memoria.set(PRE + soc.id, text);
    bases.set(soc, { text, net: text });
    escrits.set(soc.id, { text, soc });
    ple = false;
  } catch {
    ple = true;
  }
  return !ple;
}

export function esborra(id) {
  if (permet) localStorage.removeItem(PRE + id);
  memoria.delete(PRE + id);
  escrits.delete(id);
}

export function llista() {
  const claus = permet ? Object.keys(localStorage) : [...memoria.keys()];
  return claus
    .filter(c => c.startsWith(PRE))
    .map(llegeix)
    .filter(s => s && s.id && Array.isArray(s.alumnes))
    .sort((a, b) => (a.modificat < b.modificat ? 1 : -1));
}

/* Avisa quan una altra pestanya desa un sociograma o l'esborra (hiEs = false). Es torna a mirar perquè el que porta
   l'avís ja pot ser vell. */
export function escolta(fes) {
  addEventListener('storage', e => {
    if (!e.key?.startsWith(PRE)) return;
    const id = e.key.slice(PRE.length);
    const meu = escrits.get(id);
    ple = false;
    /* L'han esborrat just quan aquí es desava: no ha de tornar. Si el que hi ha és d'una altra pestanya, es queda. */
    if (e.newValue === null && meu?.text === textDe(e.key)) esborra(id);
    /* Encara que ja no sigui a la pantalla (per torns no hi és mai): si l'altra desava alhora, no se'n perd res. */
    else if (meu) posaAlDia(meu.soc);
    fes(id, Boolean(textDe(e.key)));
  });
}

/* Un Map que també es recorda en recarregar la pàgina, fins que es tanca la pestanya. */
export function deSessio(clau) {
  let m = new Map();
  try { m = new Map(JSON.parse(sessionStorage.getItem(clau)) || []); } catch { /* sense memòria de sessió */ }
  return {
    get: (k) => m.get(k),
    set: (k, v) => { m.set(k, v); try { sessionStorage.setItem(clau, JSON.stringify([...m])); } catch { /* sense memòria de sessió */ } }
  };
}
