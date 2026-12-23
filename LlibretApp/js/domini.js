// SPDX-License-Identifier: AGPL-3.0-or-later
// Lògica pura de l'app: criteris, horari i recomptes. No toca el DOM ni la xarxa.

/** tipus: 'si' (marca d'incidència), 'compta' (cada toc suma), 'escala' (1 fluix, 2 bé, 3 molt bé). */
export const CRITERIS = [
  { id: 'ordinador', nom: 'Ordinador', curt: 'Ordinador', icona: 'laptop', tipus: 'si', marca: 'Sense ordinador', pista: 'Toca qui ve sense ordinador' },
  { id: 'material', nom: 'Material', curt: 'Material', icona: 'backpack', tipus: 'si', marca: 'Sense material', pista: 'Toca qui ve sense material' },
  { id: 'puntualitat', nom: 'Puntualitat', curt: 'Tard', icona: 'clock', tipus: 'si', marca: 'Arriba tard', pista: 'Toca qui arriba tard' },
  { id: 'inici', nom: 'Inici de la feina', curt: 'Triga', icona: 'hourglass', tipus: 'si', marca: 'Triga a començar', pista: 'Toca qui triga a començar a treballar' },
  { id: 'avisos', nom: 'Avisos', curt: 'Avís', icona: 'message-circle', tipus: 'compta', marca: 'Avisos per parlar', pista: 'Cada toc és un avís per parlar' },
  { id: 'treball', nom: 'Treball', curt: 'Treball', icona: 'pencil-line', tipus: 'escala', marca: 'Treball', pista: 'Un toc, fluix · dos tocs, molt bé' },
  { id: 'actitud', nom: 'Actitud', curt: 'Actitud', icona: 'smile', tipus: 'escala', marca: 'Actitud', pista: 'Un toc, fluixa · dos tocs, molt bona' },
];
export const CRITERI = Object.fromEntries(CRITERIS.map((c) => [c.id, c]));
export const IDS_CRITERIS = CRITERIS.map((c) => c.id);

/** Els continguts es valoren dues vegades, al grup i a cada alumne, i compta la mitjana de les dues notes. */
export const ASPECTES_ORAL = [
  { id: 'disseny', nom: 'Disseny', grup: true, article: 'el disseny' },
  { id: 'preparacio', nom: 'Preparació', propi: true, article: 'la preparació' },
  { id: 'continguts', nom: 'Continguts', grup: true, propi: true, article: 'la riquesa de continguts' },
  { id: 'domini', nom: 'Domini del tema', propi: true, article: 'el domini del tema' },
  { id: 'didactica', nom: 'Didàctica', propi: true, ajuda: 'Fa entendre bé el que exposa', article: 'la claredat a l’hora d’explicar-se' },
];
export const ORAL_BUIT = Object.freeze({ ...Object.fromEntries(ASPECTES_ORAL.filter((a) => a.propi).map((a) => [a.id, 0])), nota: '' });
/** Nivell d'un alumne en un aspecte: el del grup, el seu o la mitjana de tots dos. Sense cap, 0. */
export function valorOral(o, alumneId, a) {
  const v = [a.grup && o[a.id], a.propi && o.alumnes[alumneId]?.[a.id]].filter(Boolean);
  return v.length ? v.reduce((x, y) => x + y, 0) / v.length : 0;
}
/** Nota d'un alumne en una exposició: mitjana aritmètica dels sis ítems (dos del grup i quatre de seus). Si en falten, dels que ja hi ha. */
export function notaOral(o, alumneId) {
  const tots = ASPECTES_ORAL.flatMap((a) => [a.grup && [o[a.id]], a.propi && [o.alumnes[alumneId]?.[a.id]]].filter(Boolean).flat());
  const fets = tots.filter(Boolean);
  return { nota: fets.length ? fets.reduce((x, y) => x + y, 0) / fets.length : 0, fets: fets.length, total: tots.length };
}
/** Qui no té cap nivell propi mentre que algun company sí que en té no va exposar: la nota del grup no li compta. */
export function haExposat(o, alumneId) {
  const te = (x) => ASPECTES_ORAL.some((a) => a.propi && x?.[a.id]);
  return te(o.alumnes[alumneId]) || !Object.values(o.alumnes).some(te);
}
/** Els orals es posen de l'1 al 4 (NA, AS, AN, AE). */
export const NIVELLS_ORAL = ['no assolit', 'satisfactori', 'notable', 'excel·lent'];
/** Els enters, sense decimals; una mitjana, amb un: «3», «2,5». */
export const textNivellOral = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ','));

/** Amb menys sessions observades que aquestes no se'n treu cap conclusió. */
export const MINIM_SESSIONS = 3;

export const COLORS = ['#2563c9', '#b4472f', '#7a4bb5', '#1f7a53', '#b96a00', '#0b7d8a', '#b03a7a', '#4d5b7c', '#8a6a12', '#3d6b1f'];

// ---------- Text i dates ----------

export const normalitza = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const dosDigits = (n) => String(n).padStart(2, '0');
export const dataISO = (d) => `${d.getFullYear()}-${dosDigits(d.getMonth() + 1)}-${dosDigits(d.getDate())}`;
export const horaHM = (d) => `${dosDigits(d.getHours())}:${dosDigits(d.getMinutes())}`;
export const deISO = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };
export const sumaDies = (iso, n) => { const d = deISO(iso); d.setDate(d.getDate() + n); return dataISO(d); };
export const minuts = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };

const DIES = ['diumenge', 'dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres', 'dissabte'];
const MESOS = ['de gener', 'de febrer', 'de març', 'd’abril', 'de maig', 'de juny', 'de juliol', 'd’agost', 'de setembre', 'd’octubre', 'de novembre', 'de desembre'];
export const diaSetmana = (iso) => DIES[deISO(iso).getDay()];
export const dataLlarga = (iso) => { const d = deISO(iso); return `${DIES[d.getDay()]}, ${d.getDate()} ${MESOS[d.getMonth()]}`; };
export const dataCurta = (iso) => { const d = deISO(iso); return `${d.getDate()}/${d.getMonth() + 1}`; };
export const majuscula = (t) => (t ? t[0].toLocaleUpperCase('ca') + t.slice(1) : t);

// ---------- Alumnat ----------

const ordre = new Intl.Collator('ca', { sensitivity: 'base' });
export const ordenaAlumnes = (llista, per = 'cognoms') => [...llista].sort((a, b) => (per === 'nom'
  ? ordre.compare(a.nom, b.nom) || ordre.compare(a.cognoms, b.cognoms)
  : ordre.compare(a.cognoms, b.cognoms) || ordre.compare(a.nom, b.nom)));

export function alumnesDe(estat, materiaId, per) {
  const perId = new Map(estat.alumnes.map((a) => [a.id, a]));
  return ordenaAlumnes((estat.matricules[materiaId] || []).map((id) => perId.get(id)).filter(Boolean), per);
}

/**
 * Nom de pila de cada alumne, { id: nom }. Si n'hi ha dos d'iguals, amb les lletres del cognom que calguin per distingir-los
 * («Pau Bl.», «Pau Bo.»). Amb `sempre`, tots porten almenys la inicial.
 */
export function nomsCurts(alumnes, { sempre = false } = {}) {
  const amb = (a, k) => (k && a.cognoms ? `${a.nom} ${a.cognoms.slice(0, k).trim()}${k < a.cognoms.length ? '.' : ''}` : a.nom);
  return Object.fromEntries(alumnes.map((a) => {
    const iguals = alumnes.filter((b) => b.id !== a.id && normalitza(b.nom) === normalitza(a.nom)); let k = sempre || iguals.length ? 1 : 0;
    while (k && k < a.cognoms.length && iguals.some((b) => normalitza(amb(b, k)) === normalitza(amb(a, k)))) k++;
    return [a.id, amb(a, k)];
  }));
}

/** «el Pau», «la Irene», «l’Aya». Sense article conegut, només el nom. */
export function nomAmbArticle(alumne) {
  const nom = alumne.nom;
  if (alumne.article !== 'el' && alumne.article !== 'la') return nom;
  const t = nom.toLowerCase();
  const pla = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const consonantica = /^(h?[iy][aeou]|h?u[aeio]|y)/.test(pla); // Ian, Youssef, Hug no; Ian i Yasmin sí
  const vocal = /^h?[aeiou]/.test(pla) && !consonantica;
  if (!vocal) return `${alumne.article} ${nom}`;
  // Femení amb i/u àtona: «la Irene», però «l’Índia».
  if (alumne.article === 'la' && /^h?[iu]/.test(t)) return `la ${nom}`;
  return `l’${nom}`;
}

// ---------- Horari ----------

export function materiaDeTitol(estat, titol, data) {
  const t = normalitza(titol);
  const candidates = estat.materies.filter((m) => m.calendari && normalitza(m.calendari) === t);
  if (!candidates.length) return { materia: null, dubte: [] };
  const rotatives = candidates.filter((m) => m.grup);
  if (!rotatives.length) return { materia: candidates[0], dubte: [] };
  const grup = normalitza(estat.steam?.[data]);
  const trobada = grup && rotatives.find((m) => normalitza(m.grup) === grup);
  return trobada ? { materia: trobada, dubte: [] } : { materia: null, dubte: rotatives };
}

/** Classes d'un dia: primer el calendari; si la data no hi és coberta, l'horari setmanal. */
export function classesDelDia(estat, data) {
  const cal = estat.calendari;
  let base = [];
  if (cal?.des && data >= cal.des && data <= cal.fins) base = cal.dies[data] || [];
  else base = (estat.horari || []).filter((h) => h.dia === deISO(data).getDay());
  return base.map((c) => ({ data, inici: c.inici, fi: c.fi, titol: c.titol, ...materiaDeTitol(estat, c.titol, data) }))
    .sort((a, b) => a.inici.localeCompare(b.inici));
}

/** La classe que es fa ara (des de cinc minuts abans), o null. Si dues es toquen, mana la que comença. */
export function classeActual(estat, ara) {
  const m = ara.getHours() * 60 + ara.getMinutes();
  const possibles = classesDelDia(estat, dataISO(ara)).filter((c) => m >= minuts(c.inici) - 5 && m < minuts(c.fi));
  return possibles.at(-1) || null;
}

/** La classe que toca ara, si no és la d'aquesta sessió. Mentre la sessió no s'ha acabat, o si la mateixa matèria continua l'hora següent, null. */
export function altraClasseAra(estat, ara, sessio) {
  const c = classeActual(estat, ara); if (!c || (!c.materia && !c.dubte.length)) return null;
  if (sessio.data === c.data) {
    if (horaHM(ara) < sessio.fi && horaHM(ara) >= sessio.inici) return null;
    if (c.materia?.id === sessio.materia && (c.inici === sessio.inici || c.inici === sessio.fi)) return null;
  }
  return c;
}

export function classeSeguent(estat, ara, dies = 20) {
  const avui = dataISO(ara); const hm = horaHM(ara);
  for (let i = 0; i <= dies; i++) {
    const data = sumaDies(avui, i);
    const c = classesDelDia(estat, data).find((x) => (x.materia || x.dubte.length) && (i > 0 || x.inici > hm));
    if (c) return c;
  }
  return null;
}

// ---------- Sessions ----------

export const idSessio = (data, inici, materia) => `${data}_${inici.replace(':', '')}_${materia}`;

export const novaSessio = (classe, materiaId, criteris = IDS_CRITERIS) => ({
  id: idSessio(classe.data, classe.inici, materiaId),
  data: classe.data, inici: classe.inici, fi: classe.fi, materia: materiaId,
  criteris: [...criteris], abast: null, absents: [], obs: {}, nota: '', tancada: false, modificat: 0,
});

const buit = (v) => v === undefined || v === null || v === '' || v === 0;

export function posaMarca(sessio, alumneId, clau, valor) {
  const obs = { ...(sessio.obs[alumneId] || {}) };
  if (buit(valor) || (CRITERI[clau]?.tipus === 'escala' && valor === 2)) delete obs[clau]; else obs[clau] = valor;
  const tots = { ...sessio.obs };
  if (Object.keys(obs).length) tots[alumneId] = obs; else delete tots[alumneId];
  return { ...sessio, obs: tots };
}

/** Valor que queda després de tocar un alumne amb una eina seleccionada. */
export function seguentValor(clau, actual) {
  const tipus = CRITERI[clau]?.tipus;
  if (tipus === 'compta') return (actual || 0) + 1;
  if (tipus === 'escala') return { 1: 3, 3: 2 }[actual] || 1;
  return actual ? 0 : 1;
}

/** Amb «Només alguns», compten els triats i qualsevol que tingui una marca o una nota. */
export const esObservat = (s, alumneId) => !s.absents.includes(alumneId) && (!s.abast || s.abast.includes(alumneId) || Boolean(s.obs[alumneId]));

/** Qui es va incorporar al grup més tard (`altes`: { matèria: { alumne: data } }) no hi era a les sessions d'abans. */
export const hiEra = (estat, s, alumneId) => (estat.matricules[s.materia] || []).includes(alumneId) && s.data >= (estat.altes?.[s.materia]?.[alumneId] || '');

export const nombreMarques = (s) => Object.values(s.obs).reduce((n, o) => n + Object.keys(o).length, 0) + s.absents.length;

/** Una sessió sense tancar només diu alguna cosa dels criteris on hi ha marques. */
export function criterisValids(s) {
  if (s.tancada) return s.criteris;
  const marcats = new Set(Object.values(s.obs).flatMap(Object.keys));
  return s.criteris.filter((c) => marcats.has(c));
}

// ---------- Recomptes ----------

export function trimestreDe(estat, data) {
  const t = estat.config.trimestres;
  return (t.find((x) => data >= x.inici && data <= x.fi) || t.findLast((x) => data >= x.inici) || t[0]).n;
}

export function nivellCriteri(clau, r) {
  if (!r || r.sessions < MINIM_SESSIONS) return null;
  const tipus = CRITERI[clau].tipus;
  if (tipus === 'escala') {
    const m = r.suma / r.sessions;
    return m >= 2.25 ? 4 : m >= 1.85 ? 3 : m >= 1.6 ? 2 : 1;
  }
  const taxa = (tipus === 'compta' ? r.suma : r.cops) / r.sessions;
  if (taxa === 0) return 4;
  return tipus === 'compta' ? (taxa <= 0.2 ? 3 : taxa <= 0.6 ? 2 : 1) : (taxa <= 0.12 ? 3 : taxa <= 0.34 ? 2 : 1);
}

export function nivellOral(valors) {
  if (!valors.length) return null;
  const m = valors.reduce((a, b) => a + b, 0) / valors.length;
  return m >= 3.5 ? 4 : m >= 2.5 ? 3 : m >= 1.75 ? 2 : 1;
}

/** Amb menys sessions que aquestes no es diu si un aspecte millora o empitjora. */
export const MINIM_EVOLUCIO = 8;
/**
 * Compara la primera meitat de les sessions amb la segona: 1 millora, -1 empitjora, 0 sense un canvi clar.
 * `punts`: per ordre de data, 1 si va ser molt bé, 0 bé i -1 si hi va haver una incidència. Demana una diferència de tres marques
 * o més, d'una quarta part de les sessions i clarament més gran que la variació d'un dia a l'altre: amb marques posades a l'atzar, només
 * hi veu una tendència en un 2 % dels casos, aproximadament.
 */
export function evolucio(punts) {
  const m = Math.floor(punts.length / 2); if (punts.length < MINIM_EVOLUCIO) return 0;
  const suma = (l) => l.reduce((x, y) => x + y, 0); const canvi = suma(punts.slice(-m)) - suma(punts.slice(0, m));
  const mitjana = suma(punts) / punts.length; const variacio = Math.sqrt(suma(punts.map((x) => (x - mitjana) ** 2)));
  return Math.abs(canvi) >= Math.max(3, m * 0.25, variacio * 2.4) ? Math.sign(canvi) : 0;
}

/** Notes escrites sobre tot el grup: les de les sessions i les de les exposicions, de la més recent a la més antiga. */
export function notesGrup(estat, { materies = null, trimestre = 0 } = {}) {
  const dins = (d) => d.nota && (!materies || materies.has(d.materia)) && (!trimestre || trimestreDe(estat, d.data) === trimestre);
  return [...Object.values(estat.sessions).filter(dins).map((s) => ({ sessio: s, text: s.nota })), ...Object.values(estat.orals).filter(dins).map((o) => ({ oral: o, text: o.nota }))]
    .sort((a, b) => quan(b).localeCompare(quan(a)));
}
const quan = (h) => { const d = h.sessio || h.oral; return d.data + (d.inici || ''); };

/**
 * Resum d'un alumne. `materies`: conjunt d'ids de matèria (o null per a totes); `trimestre`: 1-3 o 0 per a tot el curs.
 */
export function resumAlumne(estat, alumneId, { materies = null, trimestre = 0 } = {}) {
  const dins = (d) => (!materies || materies.has(d.materia)) && (!trimestre || trimestreDe(estat, d.data) === trimestre);
  const criteris = Object.fromEntries(IDS_CRITERIS.map((c) => [c, { sessions: 0, cops: 0, suma: 0, amunt: 0, avall: 0, punts: [] }]));
  const r = { sessions: 0, absencies: 0, destaca: 0, criteris, notes: [], historial: [], orals: [] };
  for (const s of Object.values(estat.sessions).filter(dins).sort((a, b) => quan({ sessio: a }).localeCompare(quan({ sessio: b })))) {
    const obs = s.obs[alumneId];
    if (obs?.nota) r.notes.push({ sessio: s, text: obs.nota });
    if (s.absents.includes(alumneId)) { r.absencies++; r.historial.push({ tipus: 'absent', sessio: s, obs }); continue; }
    if (!esObservat(s, alumneId) || (!hiEra(estat, s, alumneId) && !obs)) continue;
    const valids = criterisValids(s);
    if (valids.length) r.sessions++;
    for (const c of valids) {
      const x = r.criteris[c]; if (!x) continue;
      const v = obs?.[c];
      x.sessions++;
      if (CRITERI[c].tipus === 'escala') { x.suma += v || 2; if (v === 3) x.amunt++; if (v === 1) x.avall++; } else x.suma += v || 0;
      if (v) x.cops++;
      x.punts.push(CRITERI[c].tipus === 'escala' ? (v || 2) - 2 : v ? -1 : 0);
    }
    if (obs?.destaca) r.destaca++;
    if (obs) r.historial.push({ tipus: 'sessio', sessio: s, obs });
  }
  for (const o of Object.values(estat.orals)) {
    const propi = o.alumnes[alumneId];
    if (!propi || !dins(o)) continue;
    const valors = haExposat(o, alumneId) ? Object.fromEntries(ASPECTES_ORAL.map((a) => [a.id, valorOral(o, alumneId, a)])) : {};
    if (Object.values(valors).some(Boolean)) r.orals.push({ oral: o, valors, nota: propi.nota || '' });
    r.historial.push({ tipus: 'oral', oral: o, valors, nota: propi.nota || '' });
    if (propi.nota) r.notes.push({ oral: o, text: propi.nota });
  }
  r.historial.sort((a, b) => quan(b).localeCompare(quan(a)));
  r.notes.sort((a, b) => quan(b).localeCompare(quan(a)));
  r.nivells = Object.fromEntries(IDS_CRITERIS.map((c) => [c, nivellCriteri(c, criteris[c])]));
  r.evolucio = Object.fromEntries(IDS_CRITERIS.map((c) => [c, evolucio(criteris[c].punts)]));
  r.oral = {};
  for (const a of ASPECTES_ORAL) {
    const v = r.orals.map((o) => o.valors[a.id]).filter(Boolean);
    r.oral[a.id] = v.length ? v.reduce((x, y) => x + y, 0) / v.length : null;
  }
  // La mateixa nota que es veu en avaluar: mitjana dels sis ítems i, si n'hi ha més d'una, de les exposicions.
  const notesOrals = r.orals.map((x) => notaOral(x.oral, alumneId).nota).filter(Boolean);
  r.notaOral = notesOrals.length ? notesOrals.reduce((x, y) => x + y, 0) / notesOrals.length : 0;
  r.nivells.oral = nivellOral(Object.values(r.oral).filter(Boolean));
  return r;
}

export function textMarca(clau, valor) {
  const c = CRITERI[clau];
  if (clau === 'destaca') return 'Destaca';
  if (clau === 'nota') return valor;
  if (!c) return clau;
  if (c.tipus === 'compta') return valor === 1 ? '1 avís' : `${valor} avisos`;
  if (c.tipus === 'escala') return `${c.nom}: ${valor === 1 ? (clau === 'actitud' ? 'fluixa' : 'fluix') : (clau === 'actitud' ? 'molt bona' : 'molt bé')}`;
  return c.marca;
}
