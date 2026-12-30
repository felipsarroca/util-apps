/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Els sociogrames es desen només en aquest navegador (localStorage). */
const PRE = 'sociograma:';
const memoria = new Map();
let permet = true;

/* N'hi ha prou de poder-hi llegir: si és ple, no s'hi pot escriure, però el que ja hi ha s'ha de veure. */
try { localStorage.getItem(PRE); } catch { permet = false; }

export const esDesa = () => permet;
export const SENSE_LLOC = 'El navegador no pot desar més dades. Desa’n una còpia i esborra sociogrames antics.';

function llegeix(clau) {
  const text = permet ? localStorage.getItem(clau) : memoria.get(clau);
  if (!text) return null;
  try { return JSON.parse(text); } catch { return null; }
}

export function obre(id) {
  return llegeix(PRE + id);
}

export function desa(soc) {
  soc.modificat = new Date().toISOString();
  const text = JSON.stringify(soc);
  if (!permet) { memoria.set(PRE + soc.id, text); return true; }
  try {
    localStorage.setItem(PRE + soc.id, text);
    return true;
  } catch {
    return false;
  }
}

export function esborra(id) {
  if (permet) localStorage.removeItem(PRE + id);
  memoria.delete(PRE + id);
}

export function llista() {
  const claus = permet ? Object.keys(localStorage) : [...memoria.keys()];
  return claus
    .filter(c => c.startsWith(PRE))
    .map(llegeix)
    .filter(s => s && s.id && Array.isArray(s.alumnes))
    .sort((a, b) => (a.modificat < b.modificat ? 1 : -1));
}

/* Avisa quan una altra pestanya desa un sociograma o l'esborra (nou = null). Es torna a llegir perquè
   el que porta l'avís ja pot ser vell. */
export function escolta(fes) {
  addEventListener('storage', e => { if (e.key?.startsWith(PRE)) fes(e.key.slice(PRE.length), llegeix(e.key)); });
}
