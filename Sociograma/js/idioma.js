/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Idioma de la interfície. El text en català fa de clau: si faltés cap traducció, es veuria en català, mai en blanc.
   Per afegir-ne un: el nom a IDIOMES, el fitxer a js/idiomes i a la llista de sw.js. «node --test» diu què hi falta. */

export const IDIOMES = { ca: 'Català', es: 'Castellano', eu: 'Euskara', gl: 'Galego', en: 'English', fr: 'Français', it: 'Italiano', pt: 'Português' };
const LOCAL = { en: 'en-GB', pt: 'pt-PT' };
/* El Chrome no sap escriure dates ni llistes en basc i en gallec: les faria en la llengua del navegador. */
const PROPI = {
  eu: { i: 'eta', data: (dia, mes, any) => `${any}/${mes}/${dia}` },
  gl: { i: 'e', data: (dia, mes, any) => `${dia}/${mes}/${any}` }
};
const textos = { ca: {} };
let ara = 'ca';

export const idioma = () => ara;
/* Per a dates, llistes i plurals. */
export const local = (codi = ara) => LOCAL[codi] ?? codi;

/* L'espai del tant per cent no es parteix entre dues línies. */
const posa = (text, dades) => (dades ? text.replace(/\{(\w+)\}/g, (tot, k) => (k in dades ? dades[k] : tot)) : text).replace(/(\d) %/g, '$1\u00a0%').replace(/% (\d)/g, '%\u00a0$1');
const de = (text) => textos[ara][text] ?? text;

/* tr('Hola, {nom}', { nom }): els espais que no es donen queden tal com són, i els pot omplir «trossos». */
export const tr = (text, dades) => posa(de(text), dades);

/* Singular o plural. Totes dues formes porten {n}, perquè hi ha llengües on el singular també val per al zero. */
const regles = {};
export const esUn = (n) => (regles[ara] ??= new Intl.PluralRules(local())).select(n) === 'one';
export const trn = (n, una, diverses, dades) => tr(esUn(n) ? una : diverses, { n, ...dades });

/* Una frase ja traduïda, amb elements de la pàgina (un nom en negreta, un enllaç, una icona) al lloc de cada espai. */
export const trossos = (text, elements) => text.split(/\{(\w+)\}/).map((x, i) => (i % 2 ? elements[x] ?? `{${x}}` : x));
export const trh = (text, elements) => trossos(de(text), elements);

/* «Laia, Aina i Dídac», segons la llengua. Amb elements de la pàgina en lloc de noms, «llistaAmb». */
export const llistaDe = (l) => llistaAmb(l.map(String)).join('');
export function llistaAmb(elements) {
  const propi = PROPI[ara];
  if (propi) return elements.flatMap((x, k) => (k ? [k === elements.length - 1 ? ` ${propi.i} ` : ', ', x] : [x]));
  const k = elements.values();
  /* Hi va el text de debò: en castellà, «y» passa a «e» davant d'«Inés». */
  return new Intl.ListFormat(local(), { type: 'conjunction' }).formatToParts(elements.map(x => x.textContent ?? x)).map(x => (x.type === 'element' ? k.next().value : x.value));
}

/* «30 de des. del 2026» */
export function dataCurta(iso) {
  const quan = new Date(iso), dos = (n) => String(n).padStart(2, '0');
  return PROPI[ara]?.data(dos(quan.getDate()), dos(quan.getMonth() + 1), quan.getFullYear())
    ?? new Intl.DateTimeFormat(local(), { day: 'numeric', month: 'short', year: 'numeric' }).format(quan);
}

/* Marca un text que es tradueix més tard. */
export const perTraduir = (text) => text;

async function carrega(codi) {
  textos[codi] ??= (await import(`./idiomes/${codi}.js`)).default;
}

/* Si no s'ha pogut carregar (sense internet i sense la còpia), es queda en la llengua que hi havia. */
const oients = new Set();
let demanat = '';
export async function posaIdioma(codi) {
  const nou = Object.hasOwn(IDIOMES, codi) ? codi : 'ca';
  demanat = nou;
  try { await carrega(nou); } catch { return false; }
  /* Si mentrestant se n'ha triat una altra, val l'última. */
  if (demanat !== nou || ara === nou) return true;
  ara = nou;
  if (globalThis.document) document.documentElement.lang = local();
  oients.forEach(f => f());
  return true;
}
/* f() cada vegada que canvia la llengua. */
export const escoltaIdioma = (f) => { oients.add(f); return () => oients.delete(f); };

/* Com es diuen les coses en una altra llengua, sense canviar la de la pantalla. Null si no es pot carregar. */
export async function diccionari(codi) {
  try { await carrega(codi); } catch { return null; }
  return (text) => textos[codi][text] ?? text;
}

const CLAU = 'sociograma-idioma';
const valid = (codi) => (Object.hasOwn(IDIOMES, codi ?? '') ? codi : null);
/* La que s'ha triat en aquesta pestanya: a l'adreça (?lang=) o, l'alumnat, al selector. */
export function idiomaAqui() {
  const adreca = valid(new URLSearchParams(location.search).get('lang'));
  if (adreca) return adreca;
  try { return valid(sessionStorage.getItem(CLAU)); } catch { return null; }
}
/* La d'aquesta pestanya, la que el docent va triar un altre dia o la primera del navegador que tinguem. Si no en tenim cap, anglès. */
export function idiomaInicial() {
  let triat = idiomaAqui();
  try { triat ??= valid(localStorage.getItem(CLAU)); } catch { /* sense desament no hi ha res triat */ }
  if (triat) return triat;
  const seus = [...(navigator.languages || []), navigator.language].filter(Boolean).map(t => t.toLowerCase().split('-')[0]);
  return seus.find(t => Object.hasOwn(IDIOMES, t)) ?? (seus.length ? 'en' : 'ca');
}
/* El docent se la troba posada l'endemà. La de l'alumnat només val per a aquesta pestanya: l'ordinador pot ser compartit. */
export function desaIdioma(codi, nomesAqui = false) {
  /* El que es tria a la pantalla passa davant del que deia l'adreça. */
  const adreca = new URL(location.href);
  if (adreca.searchParams.has('lang')) { adreca.searchParams.delete('lang'); history.replaceState(history.state, '', adreca); }
  try {
    if (nomesAqui) sessionStorage.setItem(CLAU, codi);
    else { sessionStorage.removeItem(CLAU); localStorage.setItem(CLAU, codi); }
  } catch { /* el navegador no deixa desar: val per a aquesta visita */ }
}
