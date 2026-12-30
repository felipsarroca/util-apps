/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Domini del sociograma: model de dades, càlculs i lectura automàtica.
   Funcions pures, sense DOM: es proven amb «node --test tests/».

   Mètode
   - Eleccions i rebuigs rebuts: quantes persones diferents han triat algú.
   - Elecció mútua: dues persones que es trien en el mateix àmbit (totes dues per
     treballar o totes dues per amistat). Rebuig mutu: s'eviten, sigui per al que sigui.
   - Molt o poc triat: es compara amb el que sortiria per atzar (p ≤ 0,05),
     segons Newcomb i Bukowski (1983). La probabilitat es calcula per a cada
     classe amb les respostes reals (distribució de Poisson-binomial).
     A més, «molt» vol dir sempre tres persones o més: una o dues no etiqueten ningú.
   - Una sola elecció: adaptat de García Bacete i Cillessen (2017), Frontiers in
     Psychology 8, 1836, que ajunten els casos de zero i una elecció amb menys rebuigs
     que la mitjana. És nostre separar-los i demanar que la mitjana d'eleccions passi
     de dues (si no, rebre'n una és el més normal).
   - Tipus: criteris resumits i adaptats a l'adolescència per Muñoz Tinoco,
     Moreno i Jiménez (2008), Psicothema 20(4), 665-671, taula 1.
   - Índexs de grup: Martínez-Olmo (2021), Universitat de Barcelona. */

export const ALFA = 0.05;
const MINIM = 3;
export const SENSE_LIMIT = 0;
export const MAX_ALUMNES = 45;

export const AMBITS = {
  academic: { nom: 'Acadèmic', per: 'per treballar' },
  amistat: { nom: 'Amistat', per: 'per amistat' }
};
/* Una pregunta «fora del dibuix» parla de com és algú («Qui ajuda els altres?»), no d'amb qui es vol estar.
   Es respon igual i es consulta a part, però no compta a cap vista, ni als grups, ni als equips. */
export const FORA = 'fora';
export const nomAmbit = (ambit) => AMBITS[ambit]?.nom ?? 'Fora del dibuix';
export const esPositiva = (q) => q.signe === 1 && q.ambit !== FORA;

/* ---------- utilitats ---------- */

export function creaId(prefix = '') {
  const lletres = 'abcdefghijkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  return prefix + Array.from(bytes, b => lletres[b % lletres.length]).join('');
}

/* Generador pseudoaleatori amb llavor: les mateixes dades fan sempre el mateix dibuix. */
export function atzar(llavor) {
  let a = llavor >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function llavorDe(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const comparador = new Intl.Collator('ca', { sensitivity: 'base', numeric: true });
/* Les lletres tal com es veuen: una bandera o un emoji compost en són una de sola, i no s'han de partir mai. */
const segments = globalThis.Intl?.Segmenter ? new Intl.Segmenter('ca', { granularity: 'grapheme' }) : null;
const lletres = (t) => (segments ? Array.from(segments.segment(t), x => x.segment) : [...t]);
/* La més llarga de les habituals ocupa una vintena de posicions: no cal mirar gaire més enllà del tall. */
export const retalla = (t, n) => lletres(t.slice(0, n * 20)).slice(0, n).join('');
/* Un emoji al costat del nom, per a qui encara no llegeix, no compta per ordenar ni fa de cognom. */
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u;
const senseEmoji = (nom) => (EMOJI.test(nom) ? lletres(nom).filter(x => !EMOJI.test(x)).join('').replace(/\s+/g, ' ').trim() : nom);
export const ordenaPerNom = (llista) => llista.map(a => [senseEmoji(a.nom), a]).sort(([a], [b]) => comparador.compare(a, b)).map(([, a]) => a);

/* ---------- llista de la classe ---------- */

/* Treu numeració, pics, tabuladors, espais sobrants i caràcters invisibles d'una llista enganxada.
   Els PDF solen portar els accents separats de la lletra: s'ajunten perquè dos noms iguals ho siguin de debò. */
export function netejaLlista(text) {
  return text
    .normalize('NFC')
    .replace(/[\u00ad\u200b\u200e\u200f\u2060\ufeff]/g, '')
    .split(/\r?\n/)
    .map(l => l.replace(/^\s*(?:\d{1,3}\s*[.)\-–:]?\s+|[•·*\-–]\s*)/, '').replace(/\t+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(l => l && /\p{L}/u.test(l));
}

/* «Cognom Cognom, Nom» és el format habitual de les llistes de centre. */
export function semblaAmbCognoms(noms) {
  if (noms.length < 2) return false;
  const ambComa = noms.filter(n => /^[^,]+,\s*\S+/.test(n)).length;
  const llargs = noms.filter(n => senseEmoji(n).split(' ').length >= 3).length;
  return ambComa >= noms.length * 0.6 || llargs >= noms.length * 0.6;
}

const PARTICULES = new Set(['de', 'del', 'dels', 'la', 'las', 'les', 'los', 'el', 'els', 'da', 'das', 'do', 'dos', 'i', 'y', 'van', 'von', 'al', 'ben', 'bin', 'ait', 'ou', "d'"]);

function partsDelNom(text) {
  const complet = senseEmoji(text);
  if (complet !== text) {
    const p = partsDelNom(complet);
    return { ...p, nom: `${lletres(text).filter(x => EMOJI.test(x)).join('')} ${p.nom}` };
  }
  if (complet.includes(',')) {
    const [cognoms, nom] = complet.split(',').map(s => s.trim());
    return { nom, cognoms: cognoms.split(' ') };
  }
  const p = complet.split(' ');
  /* Sense coma, el primer mot és el nom; si n'hi ha quatre o més, el nom és compost. */
  const n = p.length >= 4 && !PARTICULES.has(p[1].toLowerCase()) ? 2 : 1;
  return { nom: p.slice(0, n).join(' '), cognoms: p.slice(n) };
}

const majuscula = (s) => s.replace(/\p{L}+/gu, (m, i) => (m.length > 1 && m === m.toUpperCase()) || i === 0 ? m[0].toUpperCase() + m.slice(1).toLowerCase() : m);

/* Deixa nom i inicial. Si es repeteixen, hi afegeix lletres fins que es distingeixen. */
export function escurcaNoms(noms) {
  const parts = noms.map(partsDelNom).map(p => ({
    nom: majuscula(p.nom),
    cognom: majuscula((p.cognoms.filter(c => !PARTICULES.has(c.toLowerCase()))[0] || p.cognoms[0] || '')),
    segon: majuscula((p.cognoms.filter(c => !PARTICULES.has(c.toLowerCase()))[1] || ''))
  }));
  const fes = (p, k) => (p.cognom ? `${p.nom} ${p.cognom.slice(0, k)}${k < p.cognom.length ? '.' : ''}` : p.nom);
  const llarg = parts.map(() => 1);
  for (let volta = 0; volta < 14; volta++) {
    const vistos = new Map();
    parts.forEach((p, i) => {
      const c = fes(p, llarg[i]).toLowerCase();
      vistos.set(c, [...(vistos.get(c) || []), i]);
    });
    const repetits = [...vistos.values()].filter(v => v.length > 1).flat();
    if (!repetits.length) break;
    repetits.forEach(i => { llarg[i]++; });
  }
  const sortida = parts.map((p, i) => fes(p, Math.min(llarg[i], Math.max(1, p.cognom.length))));
  return sortida.map((s, i) => (sortida.indexOf(s) !== sortida.lastIndexOf(s) && parts[i].segon ? `${s} ${parts[i].segon[0]}.` : s));
}

/* Etiquetes curtes per als dibuixos: els noms llargs s'abreugen sense que dos quedin iguals.
   Els noms sencers són a la fitxa, a les taules i a la lectura en veu alta. */
const LLARG = 19;
export function abreuja(noms) {
  const llarg = (t) => t.length > LLARG && lletres(t).length > LLARG;
  const talla = (t) => (llarg(t) ? `${retalla(t, LLARG - 1).trimEnd()}…` : t);
  const inicial = (t) => (EMOJI.test(t) ? t : `${lletres(t)[0]}.`);
  const fes = (nom) => {
    if (!llarg(nom)) return nom;
    const p = nom.split(' ').filter((t, i) => !i || !PARTICULES.has(t.toLowerCase()));
    return talla(p.length > 2 ? `${p[0]} ${p.slice(1, -1).map(inicial).join(' ')} ${p.at(-1)}` : nom);
  };
  let surt = noms.map(fes);
  const repetit = (l, i) => llarg(noms[i]) && l.some((t, j) => j !== i && t === l[i]);
  surt = surt.map((t, i) => (repetit(surt, i) ? `${retalla(noms[i], 8)}…${lletres(noms[i]).slice(-10).join('')}` : t));
  return surt.map((t, i) => (repetit(surt, i) ? `${retalla(t, 15)}… ${i + 1}` : t));
}

export function nomsRepetits(alumnes) {
  const clau = (a) => a.nom.normalize('NFC').trim().toLowerCase();
  const vistos = new Set();
  const rep = new Set();
  alumnes.forEach(a => {
    const c = clau(a);
    if (vistos.has(c)) rep.add(c);
    vistos.add(c);
  });
  return alumnes.filter(a => rep.has(clau(a))).map(a => a.id);
}

/* ---------- model ---------- */

export function nouSociograma(dades = {}) {
  const ara = new Date().toISOString();
  return {
    v: 1,
    id: creaId('s'),
    titol: '',
    creat: ara,
    modificat: ara,
    alumnes: [],
    preguntes: [],
    respostes: {},
    codi: null,
    origen: null,
    ...dades
  };
}

export const novaPregunta = (dades = {}) => ({ id: creaId('q'), text: '', ambit: 'academic', signe: 1, max: 3, ...dades });

/* Canvia si canvien les preguntes o quantes persones es poden triar: unes respostes fetes amb un
   qüestionari antic no es barregen mai amb les del nou. L'ordre, l'àmbit i el sentit no hi compten. */
export const empremta = (soc) => String(llavorDe(JSON.stringify(soc.preguntes.map(q => [q.id, q.text.trim(), q.max]).sort((a, b) => (a[0] < b[0] ? -1 : 1)))));

/* Mateixa classe i mateixes preguntes, sense respostes, per comparar-les més endavant. */
export function tornaAPassar(soc, titol) {
  return nouSociograma({
    titol,
    origen: soc.id,
    alumnes: soc.alumnes.map(a => ({ ...a })),
    preguntes: soc.preguntes.map(q => ({ ...q })),
    ...(soc.numeros ? { numeros: [...soc.numeros] } : {})
  });
}

/* Quantes persones es poden triar de debò en una pregunta. */
export const maxReal = (pregunta, n) => Math.max(0, Math.min(pregunta.max === SENSE_LIMIT ? Infinity : pregunta.max, n - 1));

/* Valida i neteja unes respostes: cap repetida, cap a un mateix, cap de fora de la llista. */
export function netejaRespostes(soc, alumneId, tries) {
  const ids = new Set(soc.alumnes.map(a => a.id));
  if (!ids.has(alumneId)) return null;
  const net = {};
  for (const q of soc.preguntes) {
    const rebut = Array.isArray(tries?.[q.id]) ? tries[q.id] : [];
    const bons = [...new Set(rebut)].filter(id => typeof id === 'string' && ids.has(id) && id !== alumneId);
    net[q.id] = bons.slice(0, maxReal(q, soc.alumnes.length));
  }
  return net;
}

export function treuAlumne(soc, id) {
  soc.alumnes = soc.alumnes.filter(a => a.id !== id);
  delete soc.respostes[id];
  for (const r of Object.values(soc.respostes)) {
    for (const q of Object.keys(r.tries)) r.tries[q] = r.tries[q].filter(x => x !== id);
  }
}

export function treuPregunta(soc, id) {
  soc.preguntes = soc.preguntes.filter(q => q.id !== id);
  for (const r of Object.values(soc.respostes)) delete r.tries[id];
}

/* Comprova un fitxer importat. Una còpia malmesa es rebutja sencera: no se'n perd cap dada sense dir-ho. */
export function validaFitxer(dades) {
  const objecte = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
  if (!objecte(dades) || dades.tipus !== 'sociograma' || !objecte(dades.sociograma)) throw new Error('Aquest fitxer no és una còpia d’un sociograma.');
  if ((dades.versio ?? 1) !== 1) throw new Error('Aquesta còpia és d’una versió més nova. Recarrega la pàgina i torna-ho a provar.');
  const s = dades.sociograma;
  const cal = (cond) => { if (!cond) throw new Error('La còpia està malmesa i no s’ha obert. Prova-ho amb una altra.'); };
  /* Ni identificadors repetits ni noms reservats de JavaScript («constructor»…). */
  const idBo = (x) => typeof x === 'string' && /^[a-z0-9]{1,24}$/i.test(x) && !(x in {});
  const unics = (l) => new Set(l).size === l.length;
  const text = (x, llarg) => retalla(String(x ?? ''), llarg);
  cal(Array.isArray(s.alumnes) && Array.isArray(s.preguntes) && objecte(s.respostes));
  cal(s.alumnes.length <= MAX_ALUMNES && s.preguntes.length <= 20 && idBo(s.id));
  cal(s.alumnes.every(a => objecte(a) && idBo(a.id) && typeof a.nom === 'string') && unics(s.alumnes.map(a => a.id)));
  cal(s.preguntes.every(q => objecte(q) && idBo(q.id) && typeof q.text === 'string' && (Object.hasOwn(AMBITS, q.ambit) || q.ambit === FORA) && (q.signe === 1 || (q.signe === -1 && q.ambit !== FORA))
    && Number.isInteger(q.max) && q.max >= 0 && q.max <= 60) && unics(s.preguntes.map(q => q.id)));
  const net = nouSociograma({
    id: s.id,
    titol: text(s.titol, 80),
    alumnes: s.alumnes.map(a => ({ id: a.id, nom: text(a.nom, 60) })),
    preguntes: s.preguntes.map(q => ({ id: q.id, text: text(q.text, 300), ambit: q.ambit, signe: q.signe, max: q.max })),
    origen: idBo(s.origen) ? s.origen : null
  });
  if (!Number.isNaN(Date.parse(s.creat))) net.creat = text(s.creat, 30);
  for (const [id, r] of Object.entries(s.respostes)) {
    cal(objecte(r) && objecte(r.tries));
    const tries = netejaRespostes(net, id, r.tries);
    /* Hi ha d'haver totes les preguntes: si en falta una, no se sap si es va deixar en blanc o s'ha perdut. */
    cal(tries && net.preguntes.every(q => Object.hasOwn(r.tries, q.id)));
    cal(Object.entries(r.tries).every(([q, l]) => Array.isArray(l) && tries[q]?.length === l.length));
    net.respostes[id] = { quan: text(r.quan, 30), via: ['xarxa', 'aqui', 'paper'].includes(r.via) ? r.via : '', tries };
  }
  if (Array.isArray(s.numeros) && s.numeros.length <= 200 && s.numeros.every(idBo) && unics(s.numeros)) net.numeros = [...s.numeros];
  const clauBona = (k) => {
    const [ambit, ...tretes] = k.split(' ');
    return (ambit === 'tot' || Object.hasOwn(AMBITS, ambit)) && k === clauEquips(net, ambit, tretes);
  };
  const claus = objecte(s.equips) ? Object.keys(s.equips).filter(k => clauBona(k) && equipsComplets(net, s.equips[k])) : [];
  if (claus.length) {
    net.equips = { ambit: claus.includes(s.equips.ambit) ? s.equips.ambit : claus[0] };
    for (const k of claus) net.equips[k] = { llavor: Number(s.equips[k].llavor) || 1, llista: s.equips[k].llista.map(e => [...e]) };
  }
  return net;
}

/* Uns equips només valen si hi ha tota la classe, cadascú una sola vegada. */
export function equipsComplets(soc, equips) {
  if (!Array.isArray(equips?.llista) || !equips.llista.every(e => Array.isArray(e) && e.length)) return false;
  const l = equips.llista.flat();
  const dins = new Set(l);
  return l.length === soc.alumnes.length && dins.size === l.length && soc.alumnes.every(a => dins.has(a.id));
}

/* Cada àmbit i cada selecció de preguntes té la seva proposta. Només hi compten les positives de l'àmbit: els
   rebuigs s'eviten sempre, i les altres preguntes no hi intervenen. Per exemple, «tot q3 q7» és tot menys q3 i q7. */
export function clauEquips(soc, ambit, tretes = []) {
  const falten = soc.preguntes.filter(q => tretes.includes(q.id) && esPositiva(q) && (ambit === 'tot' || q.ambit === ambit));
  return [ambit, ...falten.map(q => q.id).sort()].join(' ');
}

/* Es projecten i s'exporten els últims equips que s'han vist; «ambit» en diu la clau. */
export function equipsActuals(soc) {
  const e = soc.equips?.[soc.equips.ambit];
  return equipsComplets(soc, e) ? e.llista : null;
}

/* De quines eleccions surten. */
export function origenEquips(soc) {
  const [ambit, ...tretes] = soc.equips.ambit.split(' ');
  const sense = soc.preguntes.filter(q => tretes.includes(q.id)).map(q => `«${q.text}»`);
  return `Equips fets amb ${ambit === 'tot' ? 'totes les eleccions' : `les eleccions ${AMBITS[ambit].per}`}${sense.length ? `, sense comptar-hi ${sense.join(' ni ')}` : ''}.`;
}

/* Números del full de paper: un cop imprès, cadascú conserva el seu encara que la llista canviï. */
export function numeracio(soc) {
  const vells = soc.numeros || [];
  const nous = ordenaPerNom(soc.alumnes.filter(a => !vells.includes(a.id))).map(a => a.id);
  return [...vells, ...nous];
}

/* ---------- probabilitat ---------- */

/* Distribució de la suma d'intents independents amb probabilitats diferents. */
export function poissonBinomial(probs) {
  let d = [1];
  for (const p of probs) {
    const n = new Array(d.length + 1).fill(0);
    for (let k = 0; k < d.length; k++) {
      n[k] += d[k] * (1 - p);
      n[k + 1] += d[k] * p;
    }
    d = n;
  }
  return d;
}

const suma = (l) => l.reduce((t, x) => t + x, 0);
export const cuaAlta = (d, x) => Math.min(1, suma(d.slice(Math.max(0, x))));
export const cuaBaixa = (d, x) => Math.min(1, suma(d.slice(0, x + 1)));

/* ---------- càlcul ---------- */

function triesDe(soc, index, preguntes) {
  const n = index.size;
  const m = Array.from({ length: n }, () => new Array(n).fill(0));
  for (const [id, r] of Object.entries(soc.respostes)) {
    const i = index.get(id);
    if (i === undefined) continue;
    for (const q of preguntes) {
      const triats = (r.tries?.[q.id] || []).map(x => index.get(x)).filter(j => j !== undefined && j !== i);
      triats.forEach(j => { m[i][j]++; });
    }
  }
  return m;
}

/* Es trien mútuament: totes dues persones, en el mateix àmbit. */
function mutuesDe(soc, index, preguntes) {
  const n = index.size;
  const surt = Array.from({ length: n }, () => new Array(n).fill(false));
  for (const ambit of Object.keys(AMBITS)) {
    const m = triesDe(soc, index, preguntes.filter(q => q.ambit === ambit));
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (m[i][j] && m[j][i]) surt[i][j] = true;
  }
  return surt;
}

/* Ordre intern barrejat, sense cap relació amb el nom: així els números que surten quan
   s'amaguen els noms no deixen endevinar qui és cadascú. */
const barreja = (soc) => soc.alumnes.map(a => [llavorDe(`${soc.id}·${a.id}`), a]).sort((x, y) => x[0] - y[0] || (x[1].id < y[1].id ? -1 : 1)).map(x => x[1]);

function relacions(soc, index, preguntes) {
  const n = index.size;
  const m = triesDe(soc, index, preguntes);
  const rebudes = new Array(n).fill(0);
  const emeses = new Array(n).fill(0);
  const mencions = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (!m[i][j]) continue;
      rebudes[j]++;
      emeses[i]++;
      mencions[j] += m[i][j];
    }
  }
  /* Per atzar, qui ha triat e persones diferents en tria una de concreta amb probabilitat e / (n − 1). */
  const p = emeses.map(e => (n > 1 ? e / (n - 1) : 0));
  const dist = Array.from({ length: n }, (_, j) => poissonBinomial(p.filter((x, i) => i !== j && x > 0)));
  return { m, rebudes, emeses, mencions, dist, mitjana: n ? suma(rebudes) / n : 0 };
}

export function calcula(soc, ambit = 'tot') {
  const alumnes = barreja(soc);
  const alfabetic = new Map(ordenaPerNom(alumnes).map((a, k) => [a.id, k]));
  const curts = abreuja(alumnes.map(a => a.nom));
  const index = new Map(alumnes.map((a, i) => [a.id, i]));
  const n = alumnes.length;
  const dins = soc.preguntes.filter(q => (ambit === 'tot' ? q.ambit !== FORA : q.ambit === ambit));
  const qPos = dins.filter(q => q.signe === 1);
  const qNeg = dins.filter(q => q.signe === -1);
  const pos = relacions(soc, index, qPos);
  const neg = relacions(soc, index, qNeg);
  pos.mutu = mutuesDe(soc, index, qPos);
  const respost = alumnes.map(a => Boolean(soc.respostes[a.id]));
  const hiHaNeg = qNeg.length > 0;
  /* Impacte: quanta gent ha esmentat algú, en positiu o en negatiu. */
  const esmenta = (i, j) => pos.m[i][j] > 0 || neg.m[i][j] > 0;
  const pImpacte = alumnes.map((_, i) => (n > 1 ? alumnes.filter((_, j) => esmenta(i, j)).length / (n - 1) : 0));

  const persones = alumnes.map((a, i) => {
    const mutues = [];
    const mutuesNeg = [];
    const opostes = [];
    for (let j = 0; j < n; j++) {
      if (pos.mutu[i][j]) mutues.push(j);
      if (neg.m[i][j] && neg.m[j][i]) mutuesNeg.push(j);
      if ((pos.m[i][j] && neg.m[j][i]) || (neg.m[i][j] && pos.m[j][i])) opostes.push(j);
    }
    const x = pos.rebudes[i];
    const y = neg.rebudes[i];
    const altPos = x >= MINIM && x > pos.mitjana && cuaAlta(pos.dist[i], x) <= ALFA;
    const altNeg = hiHaNeg && y >= MINIM && y > neg.mitjana && cuaAlta(neg.dist[i], y) <= ALFA;
    const impacte = alumnes.filter((_, k) => esmenta(k, i)).length;
    const impacteBaix = cuaBaixa(poissonBinomial(pImpacte.filter((v, k) => k !== i && v > 0)), impacte) <= ALFA;
    let tipus = 'mitja';
    if ((altPos && altNeg) || (altPos && hiHaNeg && y > neg.mitjana) || (altNeg && x > pos.mitjana)) tipus = 'controvertit';
    else if (altPos) tipus = 'preferit';
    else if (altNeg) tipus = 'rebutjat';
    else if (x === 0 && qPos.length) tipus = 'ningu';
    else if (x === 1 && pos.mitjana > 2 && (!hiHaNeg || y < neg.mitjana)) tipus = 'una';
    return {
      i, id: a.id, nom: a.nom, curt: curts[i], ordre: alfabetic.get(a.id), respost: respost[i],
      rebudes: x, emeses: pos.emeses[i], mencions: pos.mencions[i],
      rebuigs: y, rebuigsEmesos: neg.emeses[i],
      mutues, mutuesNeg, opostes, altPos, altNeg,
      /* Rebre'n tan poques no pot ser casualitat? */
      pocSegur: cuaBaixa(pos.dist[i], x) <= ALFA,
      impacte, impacteBaix, tipus
    };
  });

  const eleccions = suma(pos.emeses);
  const corresp = suma(persones.map(p => p.mutues.length));
  const contestats = respost.filter(Boolean).length;
  return {
    ambit, n, alumnes, index, persones, pos, neg, hiHaNeg,
    hiHaPos: qPos.length > 0,
    preguntes: { pos: qPos, neg: qNeg },
    participacio: { fets: contestats, total: n, pct: n ? Math.round((100 * contestats) / n) : 0 },
    correspostes: { parelles: corresp / 2, pct: eleccions ? Math.round((100 * corresp) / eleccions) : 0 },
    eleccions,
    maxPos: Math.max(0, ...pos.rebudes),
    maxNeg: Math.max(0, ...neg.rebudes)
  };
}

/* Ordre per mostrar una llista: pel nom o, si els noms estan amagats, pel número
   (l'ordre alfabètic també donaria pistes). */
export const perVeure = (res, llista, ambNoms = true) => [...llista].sort((a, b) => (ambNoms ? res.persones[a].ordre - res.persones[b].ordre : a - b));

/* ---------- grups naturals ---------- */

/* Pes d'una relació: una elecció corresposta uneix molt més que una de sola. */
function pesos(res) {
  const { n, pos } = res;
  const w = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const mencions = pos.m[i][j] + pos.m[j][i];
      if (!mencions) continue;
      w[i][j] = w[j][i] = pos.mutu[i][j] ? 3 + 0.25 * (mencions - 2) : 1 + 0.25 * (mencions - 1);
    }
  }
  return w;
}

/* Comunitats per modularitat, amb moviments locals, fusions i diversos inicis. */
export function detectaGrups(res) {
  const { n } = res;
  const w = pesos(res);
  const grau = w.map(suma);
  const total = suma(grau);
  if (!total) return { de: new Array(n).fill(-1), grups: [], modularitat: 0 };
  const rnd = atzar(llavorDe(res.alumnes.map(a => a.id).join('') + total));

  const modularitat = (de) => {
    let q = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (de[i] === de[j]) q += w[i][j] - (grau[i] * grau[j]) / total;
    return q / total;
  };

  const millora = (de) => {
    const ordre = de.map((_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [ordre[i], ordre[j]] = [ordre[j], ordre[i]];
    }
    for (let volta = 0; volta < 30; volta++) {
      let canvi = false;
      for (const i of ordre) {
        const guany = new Map([[de[i], 0]]);
        for (let j = 0; j < n; j++) if (j !== i && w[i][j]) guany.set(de[j], 0);
        for (let j = 0; j < n; j++) {
          if (j !== i && guany.has(de[j])) guany.set(de[j], guany.get(de[j]) + w[i][j] - (grau[i] * grau[j]) / total);
        }
        let millor = de[i];
        for (const [c, g] of guany) if (g > guany.get(millor) + 1e-9) millor = c;
        if (guany.get(millor) < -1e-9) millor = Math.max(...de) + 1;
        if (millor !== de[i]) { de[i] = millor; canvi = true; }
      }
      const cs = [...new Set(de)];
      for (let a = 0; a < cs.length; a++) {
        for (let b = a + 1; b < cs.length; b++) {
          let g = 0;
          for (let i = 0; i < n; i++) if (de[i] === cs[a]) for (let j = 0; j < n; j++) if (de[j] === cs[b]) g += w[i][j] - (grau[i] * grau[j]) / total;
          if (g > 1e-9) {
            for (let j = 0; j < n; j++) if (de[j] === cs[b]) de[j] = cs[a];
            canvi = true;
          }
        }
      }
      if (!canvi) break;
    }
    return de;
  };

  let millorDe = null;
  let millorQ = -Infinity;
  for (let k = 0; k < 40; k++) {
    const de = millora(Array.from({ length: n }, (_, i) => (k === 0 ? i : Math.floor(rnd() * n))));
    const q = modularitat(de);
    if (q > millorQ + 1e-9) { millorQ = q; millorDe = [...de]; }
  }

  const perC = new Map();
  millorDe.forEach((c, i) => perC.set(c, [...(perC.get(c) || []), i]));
  /* És d'un grup qui algú del grup ha triat. Qui només hi tria queda a fora: voler-hi ser no és ser-hi. */
  const acceptats = (g) => {
    const queden = g.filter(i => g.some(j => res.pos.m[j][i]));
    return queden.length === g.length ? g : acceptats(queden);
  };
  const llista = [...perC.values()].map(acceptats).filter(g => g.length > 1).sort((a, b) => b.length - a.length || a[0] - b[0]);
  const de = new Array(n).fill(-1);
  const grups = llista.map((membres, g) => {
    membres.forEach(i => { de[i] = g; });
    return { g, membres };
  });
  grups.forEach(gr => {
    let dins = 0;
    let surten = 0;
    let entren = 0;
    for (const i of gr.membres) {
      for (let j = 0; j < n; j++) {
        if (res.pos.m[i][j]) (de[j] === gr.g ? dins++ : surten++);
        if (de[j] !== gr.g && res.pos.m[j][i]) entren++;
      }
    }
    gr.intern = dins + surten ? dins / (dins + surten) : 0;
    gr.extern = dins + entren ? entren / (dins + entren) : 0;
    /* Colla tancada: trien sobretot entre ells i en reben poques de fora. */
    const mida = gr.membres.length;
    gr.tancat = mida >= 3 && mida < n && mida <= Math.max(5, Math.round(n / 4)) && gr.intern >= 0.8 && gr.extern <= 0.2;
  });
  return { de, grups, modularitat: millorQ };
}

/* Persones amb eleccions correspostes en més d'un grup. */
export function detectaPonts(res, { de, grups }) {
  return res.persones
    .map(p => {
      const altres = new Set(p.mutues.map(j => de[j]).filter(g => g >= 0 && g !== de[p.i]));
      const propi = p.mutues.some(j => de[j] === de[p.i]) && de[p.i] >= 0;
      return { i: p.i, altres: [...altres], propi };
    })
    .filter(x => x.propi && x.altres.length && grups.length > 1)
    .sort((a, b) => b.altres.length - a.altres.length || res.persones[b.i].mutues.length - res.persones[a.i].mutues.length);
}

/* ---------- lectura automàtica ---------- */

export const NOMS_TIPUS = {
  preferit: { curt: 'Rep moltes eleccions', tecnic: 'preferit' },
  rebutjat: { curt: 'Rep molts rebuigs', tecnic: 'rebutjat' },
  controvertit: { curt: 'Força eleccions i força rebuigs', tecnic: 'controvertit' },
  ningu: { curt: 'Ningú no l’ha triat', tecnic: 'ignorat' },
  una: { curt: 'Rep una sola elecció', tecnic: 'ignorat' },
  mitja: { curt: 'Posició intermèdia', tecnic: 'mitjà' }
};

/* Qui és molt més triat en un àmbit que en l'altre. Només compta si es veu en els números tal com són
   i també en proporció, perquè un àmbit pot tenir més preguntes que l'altre. */
export function diferencies(acad, amis) {
  if (!acad.hiHaPos || !amis.hiHaPos) return [];
  const factor = acad.pos.mitjana && amis.pos.mitjana ? acad.pos.mitjana / amis.pos.mitjana : 1;
  return acad.persones
    .map((p, i) => {
      const academic = p.rebudes;
      const amistat = amis.persones[i].rebudes;
      const crua = academic - amistat;
      const justa = academic - amistat * factor;
      return { i, academic, amistat, dif: crua * justa <= 0 ? 0 : Math.abs(crua) < Math.abs(justa) ? crua : justa };
    })
    .filter(d => Math.abs(d.dif) >= 3 && (Math.max(d.academic, d.amistat) >= 2 * Math.min(d.academic, d.amistat)))
    .sort((a, b) => Math.abs(b.dif) - Math.abs(a.dif));
}

/* Preguntes fora del dibuix: quants esments té cadascú i qui en té més dels que sortirien per atzar. */
export function esments(soc, res) {
  return soc.preguntes.filter(q => q.ambit === FORA).map(q => {
    const { rebudes, dist, mitjana } = relacions(soc, res.index, [q]);
    const qui = res.persones.map(p => p.i)
      .filter(i => rebudes[i] >= MINIM && rebudes[i] > mitjana && cuaAlta(dist[i], rebudes[i]) <= ALFA)
      .sort((a, b) => rebudes[b] - rebudes[a] || a - b);
    return { q, rebudes, qui };
  });
}

/* Avisos per interpretar bé el resultat. */
export function fiabilitat(res) {
  const avisos = [];
  const falten = res.participacio.total - res.participacio.fets;
  if (!res.participacio.fets) return [{ nivell: 'alt', text: 'Encara no hi ha cap resposta.' }];
  if (res.participacio.fets / res.participacio.total < 0.7) avisos.push({ nivell: 'alt', text: `Només hi ha ${res.participacio.fets} de ${res.participacio.total} respostes. Amb menys del 70 % de la classe, la imatge pot canviar molt: passa’l a qui falta.`, falten });
  else if (falten) avisos.push({ nivell: 'baix', text: `${falten === 1 ? 'Falta 1 resposta' : `Falten ${falten} respostes`}. De qui no ha respost se sap qui l’ha triat, però no a qui triaria.`, falten });
  if (res.n < 10) avisos.push({ nivell: 'baix', text: 'En grups de menys de 10 persones, les diferències poden ser casuals.' });
  const dubte = (quins) => res.persones.some(p => quins(p) && !p.pocSegur);
  const casual = [res.hiHaPos && dubte(p => !p.rebudes) && 'quedar-se sense cap elecció', dubte(p => p.tipus === 'una') && 'rebre’n una de sola'].filter(Boolean);
  if (casual.length) avisos.push({ nivell: 'baix', text: `Amb tan poques eleccions per persona, ${casual.join(' o ')} pot ser casualitat. Contrasta-ho amb el que observes.` });
  return avisos;
}

/* Capacitat del qüestionari per detectar qui queda fora: cal triar unes tres persones per àmbit. I amb dues
   preguntes o més de cada àmbit, el resultat és més estable (Babcock, Marks, Crick i Cillessen, 2014). */
export function potenciaQuestionari(preguntes, n) {
  const surt = {};
  for (const ambit of Object.keys(AMBITS)) {
    const qs = preguntes.filter(q => q.ambit === ambit && q.signe === 1);
    const tries = suma(qs.map(q => maxReal(q, n || 25)));
    surt[ambit] = { quantes: qs.length, hiEs: qs.length > 0, tries, prou: tries >= 3 };
  }
  return surt;
}

/* Cada punt té dues redaccions, per a una persona o per a diverses, sense marca de gènere. */
export function lectura(soc, res, grups) {
  const punts = [];
  const P = res.persones;
  const segons = (llista, camp) => [...llista].sort((a, b) => b[camp] - a[camp]).map(p => p.i);
  /* «rang»: l'ordre de la llista diu alguna cosa (de més a menys). */
  const afegeix = (clau, qui, una, diverses) => {
    if (!qui.length) return;
    const [titol, text, accio] = qui.length === 1 ? una : diverses;
    punts.push({ clau, titol, qui, text, accio, rang: !['ningu', 'una', 'sols'].includes(clau) });
  };
  const atzarNeg = 'Més rebuigs dels que sortirien per atzar i eleccions que no superen la mitjana.';
  const prudencia = 'El sociograma no diu el perquè: parla-hi i contrasta-ho amb l’equip docent. Si hi ha indicis d’assetjament, activa el protocol del centre.';

  if (res.hiHaPos && res.participacio.fets) {
    afegeix('ningu', P.filter(p => p.rebudes === 0).map(p => p.i),
      ['Ningú no l’ha triat', 'Això no vol dir que caigui malament.', 'Observa què fa al pati i en grup. Busca-li un equip amb algú que hagi triat i que tingui bona acceptació, i un paper on pugui destacar.'],
      ['Ningú no els ha triat', 'Això no vol dir que caiguin malament.', 'Observa què fan al pati i en grup. Busca’ls un equip amb algú que hagin triat i que tingui bona acceptació, i un paper on puguin destacar.']);
    /* Que passa desapercebut només es pot dir si se sap que gairebé ningú no l'evita. */
    const pocs = (rep) => (res.hiHaNeg ? ` i ${rep} menys rebuigs que la mitjana: és fàcil passar-ho per alt.` : '.');
    afegeix('una', P.filter(p => p.tipus === 'una').map(p => p.i),
      ['Rep una sola elecció', `Només l’ha triat una persona${pocs('rep')}`, 'Acosta-li qui l’ha triat i algú més amb bona acceptació: així no dependrà d’una sola persona.'],
      ['Reben una sola elecció', `A cadascú només l’ha triat una persona${pocs('reben')}`, 'Acosta’ls qui els ha triat i algú més amb bona acceptació: així no dependran d’una sola persona.']);
  }
  if (res.hiHaNeg) {
    afegeix('rebuig', segons(P.filter(p => p.tipus === 'rebutjat'), 'rebuigs'), ['Rep molts rebuigs', atzarNeg, prudencia], ['Reben molts rebuigs', atzarNeg, prudencia]);
    afegeix('controvertit', segons(P.filter(p => p.tipus === 'controvertit'), 'rebudes'),
      ['Força eleccions i força rebuigs', 'Té eleccions i rebuigs per sobre de la mitjana.', 'Mira amb qui s’entén i amb qui no, i dona-li responsabilitats que beneficiïn tothom.'],
      ['Força eleccions i força rebuigs', 'Tenen eleccions i rebuigs per sobre de la mitjana.', 'Mira amb qui s’entenen i amb qui no, i dona’ls responsabilitats que beneficiïn tothom.']);
  }
  if (res.hiHaPos && res.participacio.fets) {
    const mateix = new Set(res.preguntes.pos.map(q => q.ambit)).size > 1 ? 'mai la mateixa persona per al mateix' : 'mai la mateixa persona';
    afegeix('sols', P.filter(p => p.respost && p.rebudes > 0 && p.emeses > 0 && !p.mutues.length).map(p => p.i),
      ['Cap elecció corresposta', `Ha triat i l’han triat, però ${mateix}.`, 'Fes que coincideixi amb algú que ha triat, per exemple en una parella estable de treball.'],
      ['Cap elecció corresposta', `Han triat i els han triat, però ${mateix}.`, 'Fes que coincideixin amb algú que han triat, per exemple en una parella estable de treball.']);
    afegeix('preferit', segons(P.filter(p => p.tipus === 'preferit'), 'rebudes'),
      ['Rep moltes eleccions', 'Més eleccions de les que sortirien per atzar.', 'Pot ajudar a acollir algú nou o que ha quedat fora.'],
      ['Reben moltes eleccions', 'Més eleccions de les que sortirien per atzar.', 'Poden ajudar a acollir algú nou o que ha quedat fora. Reparteix-los entre els equips.']);
  }
  afegeix('pont', detectaPonts(res, grups).map(x => x.i),
    ['Fa de pont', 'Té eleccions mútues en més d’un grup.', 'Compta-hi per connectar grups que es relacionen poc.'],
    ['Fan de pont', 'Tenen eleccions mútues en més d’un grup.', 'Compta-hi per connectar grups que es relacionen poc.']);
  const tancats = grups.grups.filter(g => g.tancat);
  if (tancats.length) {
    const un = tancats.length === 1;
    punts.push({
      clau: 'tancat', titol: un ? 'Un grup tancat' : `${tancats.length} grups tancats`,
      qui: tancats.flatMap(g => g.membres), grups: tancats.map(g => g.g),
      text: 'Gairebé només es trien entre ells i quasi ningú de fora els tria.',
      accio: `${un ? 'No cal trencar-lo: amplia’l' : 'No cal trencar-los: amplia’ls'}. Suma-hi una o dues persones de fora en els treballs en equip.`
    });
  }
  if (res.ambit === 'tot') {
    const dif = diferencies(calcula(soc, 'academic'), calcula(soc, 'amistat'));
    afegeix('mes-treball', dif.filter(d => d.dif > 0).map(d => d.i),
      ['Més eleccions per treballar que per amistat', 'L’han triat sobretot per treballar.', 'Mira si també té companyia al pati i a les sortides.'],
      ['Més eleccions per treballar que per amistat', 'Els han triat sobretot per treballar.', 'Mira si també tenen companyia al pati i a les sortides.']);
    afegeix('mes-amistat', dif.filter(d => d.dif < 0).map(d => d.i),
      ['Més eleccions per amistat que per treballar', 'L’han triat sobretot per amistat.', 'Dona-li un paper clar dins de l’equip perquè la seva feina es vegi.'],
      ['Més eleccions per amistat que per treballar', 'Els han triat sobretot per amistat.', 'Dona’ls un paper clar dins de l’equip perquè la seva feina es vegi.']);
  }
  if (res.hiHaNeg) {
    const oposades = P.flatMap(p => p.opostes.filter(j => res.pos.m[p.i][j] && res.neg.m[j][p.i]).map(j => [p.i, j]));
    if (oposades.length) {
      punts.push({
        clau: 'oposades', titol: oposades.every(([i]) => i === oposades[0][0]) ? 'Tria algú que l’evita' : 'Trien algú que els evita', qui: [...new Set(oposades.flat())], parelles: oposades, sentit: true,
        text: 'La primera persona ha triat la segona, però la segona l’evita.',
        accio: 'No les ajuntis només perquè una ho demana: observa com es tracten i busca una altra companyia per a qui ha triat.'
      });
    }
    const parelles = [];
    P.forEach(p => p.mutuesNeg.forEach(j => { if (p.i < j) parelles.push([p.i, j]); }));
    if (parelles.length) {
      punts.push({
        clau: 'rebuig-mutu', titol: 'Rebuig mutu', qui: [...new Set(parelles.flat())], parelles,
        text: 'S’eviten mútuament.',
        accio: 'De moment, millor que no comparteixin equip ni seguin de costat.'
      });
    }
  }
  return punts;
}

/* En quantes preguntes ha triat algú, per àmbits. Si és mútua, en quantes s'han triat totes dues persones com a mínim:
   el nombre més baix dels dos, encara que no siguin les mateixes preguntes. */
export function forca(R, i, j, sentit) {
  const compta = (m) => (sentit === 'mutua' ? Math.min(m[i][j], m[j][i]) : sentit === 'rebuda' ? m[j][i] : m[i][j]);
  return { academic: compta(R.academic.pos.m), amistat: compta(R.amistat.pos.m) };
}

/* Persones amb qui pot anar bé i amb qui convé anar amb compte. */
export function companyia(res, i) {
  const { pos, neg, persones } = res;
  const bones = [];
  const vigila = [];
  for (let j = 0; j < res.n; j++) {
    if (j === i) continue;
    const rebuig = neg.m[i][j] || neg.m[j][i];
    if (rebuig) { vigila.push({ j, mutu: Boolean(neg.m[i][j] && neg.m[j][i]) }); continue; }
    const a = pos.m[i][j];
    const b = pos.m[j][i];
    if (!a && !b) continue;
    bones.push({ j, mutu: pos.mutu[i][j], punts: (pos.mutu[i][j] ? 10 : 0) + a * 2 + b * 2 + persones[j].rebudes / 10 });
  }
  bones.sort((x, y) => y.punts - x.punts);
  vigila.sort((x, y) => Number(y.mutu) - Number(x.mutu));
  return { bones, vigila };
}

/* ---------- evolució ---------- */

/* Compara dues vegades de la mateixa classe (tothom conserva l'identificador). Només es fan servir
   les respostes de qui ha contestat totes dues vegades: si no, un canvi de participació semblaria un canvi de relacions. */
export function evolucio(vell, soc, ambit = 'tot') {
  const hi = new Set(vell.alumnes.map(a => a.id));
  const comuns = soc.alumnes.map(a => a.id).filter(id => hi.has(id) && vell.respostes[id] && soc.respostes[id]);
  const nomes = (s) => calcula({ ...s, respostes: Object.fromEntries(comuns.map(id => [id, s.respostes[id]])) }, ambit);
  const abans = nomes(vell);
  const ara = nomes(soc);
  const canvis = [];
  ara.persones.forEach(p => {
    const k = abans.index.get(p.id);
    if (k === undefined) return;
    const vell = abans.persones[k];
    canvis.push({ i: p.i, abans: vell.rebudes, ara: p.rebudes, dif: p.rebudes - vell.rebudes });
  });
  return { canvis, comuns: comuns.length, tothom: comuns.length === Object.keys(vell.respostes).length && comuns.length === Object.keys(soc.respostes).length, abans: abans.correspostes.pct, ara: ara.correspostes.pct };
}
