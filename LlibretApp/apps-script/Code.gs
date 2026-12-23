// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * LlibretApp: servidor. Va lligat al Google Sheets amb les dades.
 *
 * Dos desplegaments del mateix codi:
 *  - Entrada (doGet): només el propietari, amb el seu compte. Dona un codi d'un sol ús per connectar un dispositiu.
 *  - Dades (doPost): accessible des de l'app, però no contesta res sense la clau d'un dispositiu connectat.
 */
const URL_APP = 'https://felipsarroca.github.io/util-apps/LlibretApp/';
/** L'adreça del desplegament de dades, la mateixa que a js/config.js. La fa servir el quadre de la IA. */
const URL_DADES = 'https://script.google.com/macros/s/AKfycbxWvKe2r1crvTV-t8vc3G4VDDeOFWvNuYOEHLkP-u8ie1homOJ68taBMGa5ye_YR5Qd/exec';
const ZONA = 'Europe/Madrid';
const MINUTS_CODI = 10;
const ERRORS_CODI = 20;

const TAULES = {
  Alumnat: ['id', 'cognoms', 'nom', 'curs', 'article'],
  Materies: ['id', 'curt', 'nom', 'calendari', 'color', 'grup'],
  Matricules: ['materia', 'alumne', 'nom', 'des_de'],
  Sessions: ['id', 'data', 'inici', 'fi', 'materia', 'criteris', 'abast', 'absents', 'nota', 'tancada', 'modificat'],
  Observacions: ['sessio', 'data', 'materia', 'alumne', 'nom', 'criteri', 'valor'],
  Orals: ['id', 'data', 'materia', 'tema', 'disseny', 'continguts', 'nota_grup', 'alumne', 'nom', 'preparacio', 'domini', 'nota', 'modificat', 'grup', 'continguts_propi', 'didactica'],
  Comentaris: ['id', 'alumne', 'nom', 'materia', 'avaluacio', 'text', 'revisat', 'modificat'],
  Frases: ['clau', 'frase'],
  Horari: ['dia', 'inici', 'fi', 'titol'],
  Config: ['clau', 'valor'],
};
const CONFIG_INICIAL = [
  ['curs', '2026-2027'],
  ['av1_inici', '2026-09-07'], ['av1_fi', '2026-11-30'],
  ['av2_inici', '2026-12-01'], ['av2_fi', '2027-04-11'],
  ['av3_inici', '2027-04-12'], ['av3_fi', '2027-06-30'],
  ['calendari_nom', 'Escola - Classes'],
  ['steam_full', ''], ['steam_docent', 'Felip'],
  // Equivalències de les pestanyes resum (de l'1 al 4).
  ['nota_sense_incidencia', '4'], ['nota_incidencia', '1'], ['nota_resta_avis', '1'],
  ['nota_fluix', '1'], ['nota_be', '3'], ['nota_molt_be', '4'],
  ['nota_NA', '1'], ['nota_AS', '2'], ['nota_AN', '3'], ['nota_AE', '4'],
];

/**
 * Pestanyes de notes: tres blocs (un per avaluació) amb una pestanya per matèria, «1a Soc3», «1a Soc4»…
 * Les escriu el servidor amb els noms abreujats. Les taules amb les dades completes queden amagades.
 */
// Cada bloc té un color (títol) i el mateix color atenuat (la fila de sota).
const COLORS_AV = [['#1a7d53', '#d0ebdd'], ['#a86200', '#f8e3c0'], ['#b93a26', '#f8d9d2']];
const COLORS_GRUP = { assistencia: ['#56617c', '#dde2ec'], aula: ['#2c4fc7', '#d6e0fb'], orals: ['#7a3fa8', '#e9daf5'] };
/** Cal canviar-lo quan es toca l'aspecte de les pestanyes: «Actualitza les notes» les torna a maquetar un sol cop. */
const ESTIL = '5';
const FILES_NOTES = 60;
/** El mateix que a js/domini.js: amb menys sessions observades, l'aspecte no es passa a la IA. */
const MINIM_SESSIONS = 3; const MINIM_EVOLUCIO = 8;
const ASPECTES = [
  ['ordinador', 'Ordinador', 'si', 'porta l’ordinador'], ['material', 'Material', 'si', 'porta el material'], ['puntualitat', 'Puntualitat', 'si', 'arriba a l’hora'],
  ['inici', 'Inici de la feina', 'si', 'es posa a treballar de seguida'], ['avisos', 'Avisos', 'compta', '4 vol dir que no cal cridar-li l’atenció per parlar'],
  ['treball', 'Treball', 'escala', 'com treballa a classe'], ['actitud', 'Actitud', 'escala', 'quina actitud té a classe'],
  ['disseny', 'Disseny', 'grup', 'exposició oral, nota de tot el grup'], ['continguts', 'Continguts', 'mixt', 'exposició oral, riquesa de continguts: mitjana de la nota del grup i la seva'],
  ['preparacio', 'Preparació', 'propi', 'exposició oral, nota individual'], ['domini', 'Domini del tema', 'propi', 'exposició oral, nota individual'],
  ['didactica', 'Didàctica', 'propi', 'exposició oral, fa entendre bé el que explica i transmet coneixement'],
];
const NOTES_ASPECTE = {
  si: 'Mitjana de les sessions observades, de l’1 al 4: 4 si tot ha anat bé, 1 si hi ha marca.',
  compta: 'Mitjana de les sessions observades, de l’1 al 4: 4 sense avisos i un punt menys per cada avís (mínim 1).',
  escala: 'Mitjana de les sessions observades, de l’1 al 4: fluix 1, bé 3, molt bé 4.',
  grup: 'Mitjana de les exposicions orals (nota de tot el grup): NA 1, AS 2, AN 3, AE 4.',
  mixt: 'Mitjana de les exposicions orals (cada vegada, mitjana entre la nota del grup i la de l’alumne): NA 1, AS 2, AN 3, AE 4.',
  propi: 'Mitjana de les exposicions orals (nota de l’alumne): NA 1, AS 2, AN 3, AE 4.',
};
const CAP_NOTES = ['Alumne', 'Sessions', 'Absències'].concat(ASPECTES.map((a) => a[1]), ['Exposicions']);
/**
 * Blocs de columnes: `des` és la posició a CAP_NOTES. Al full, davant de cada bloc hi ha una franja estreta del seu color, amb el botó
 * (− / +) que l'amaga o el mostra. També separa els grups: Sheets ajunta en un de sol els que es toquen.
 */
const AULA = ASPECTES.filter((a) => ['si', 'compta', 'escala'].includes(a[2])).length;
const BLOCS = [
  { titol: 'Assistència', colors: COLORS_GRUP.assistencia, des: 1, n: 2 }, { titol: 'A l’aula', colors: COLORS_GRUP.aula, des: 3, n: AULA },
  { titol: 'Exposicions orals', colors: COLORS_GRUP.orals, des: 3 + AULA, n: ASPECTES.length - AULA + 1 },
].map((b, i) => Object.assign(b, { franja: b.des + 1 + i, columna: b.des + 2 + i }));
const COLUMNES = CAP_NOTES.length + BLOCS.length;
/** Passa una fila de CAP_NOTES a les columnes del full, amb les franges buides. */
const ambFranges_ = (fila) => [fila[0]].concat(...BLOCS.map((b) => [''].concat(fila.slice(b.des, b.des + b.n))));
const INDICACIONS_IA = `- Escriu en català, en tercera persona i en present.
- Dues o tres frases per alumne, uns 300 caràcters, amb un to proper, respectuós i constructiu.
- Comença pel que fa bé. Si alguna nota és inferior a 2,5, acaba amb un consell concret sobre aquell aspecte.
- No escriguis xifres ni diguis «no assolit», «notable» o «excel·lent».
- No inventis res que no es pugui deduir de les notes.
- Fes que els comentaris no s’assemblin gaire entre ells.`;

// ---------- Portes d'entrada ----------

function onOpen() {
  SpreadsheetApp.getUi().createMenu('LlibretApp')
    .addItem('Observacions amb IA d’aquesta pestanya', 'mostraTextIA').addSeparator()
    .addItem('Actualitza les notes', 'actualitzaResums').addItem('Connecta un dispositiu', 'mostraCodi').addToUi();
}

function mostraCodi() {
  prepara();
  SpreadsheetApp.getUi().alert('Codi per connectar un dispositiu', `${creaCodi_()}\n\nEscriu-lo a la LlibretApp. Serveix una sola vegada i caduca d’aquí a ${MINUTS_CODI} minuts.`, SpreadsheetApp.getUi().ButtonSet.OK);
}

function doGet() {
  const actiu = Session.getActiveUser().getEmail();
  const plantilla = HtmlService.createTemplateFromFile('Entrada');
  const propietari = Boolean(actiu) && actiu === Session.getEffectiveUser().getEmail() && esPropietari_(actiu);
  plantilla.codi = '';
  plantilla.url = URL_APP;
  if (propietari) { prepara(); plantilla.codi = creaCodi_(); }
  return plantilla.evaluate().setTitle('LlibretApp · Entrada').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Al desplegament d'entrada el codi s'executa amb el compte de qui visita: cal comprovar que és l'amo del full. */
function esPropietari_(correu) {
  const amo = SpreadsheetApp.getActiveSpreadsheet().getOwner();
  return Boolean(amo) && amo.getEmail() === correu;
}

function doPost(e) {
  let r;
  try {
    const p = JSON.parse(e.postData.contents);
    r = aten_(p);
  } catch (error) {
    console.error(error && error.stack ? error.stack : error);
    r = { ok: false, error: 'intern', missatge: error && error.visible ? error.message : 'El servidor ha tingut un problema. Torna-ho a provar.' };
  }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

function aten_(p) {
  if (p.accio === 'connecta') return connecta_(String(p.codi || ''), String(p.dispositiu || ''));
  if (p.accio === 'quadre') return quadre_(p);
  const dispositiu = comprovaClau_(p.clau);
  if (!dispositiu) return { ok: false, error: 'clau', missatge: 'Aquest dispositiu no està connectat.' };
  switch (p.accio) {
    case 'tot': return { ok: true, dades: llegeixTot_(Boolean(p.fresc)) };
    case 'desa': return ambPany_(() => desa_(p.canvis));
    case 'importa': return ambPany_(() => importa_(p));
    case 'dispositius': return { ok: true, dispositius: dispositius_().map((d) => ({ id: d.id, nom: d.nom, creat: d.creat, aquest: d.id === dispositiu })) };
    case 'revoca': PropertiesService.getScriptProperties().deleteProperty(`d_${neteja_(p.id, 20)}`); return { ok: true };
    case 'surt': PropertiesService.getScriptProperties().deleteProperty(`d_${dispositiu}`); return { ok: true };
    default: throw visible_('Operació desconeguda.');
  }
}

// ---------- Claus i dispositius ----------

function resum_(text) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8));
}

function creaCodi_() {
  const lletres = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid());
  const codi = bytes.slice(0, 8).map((b) => lletres[(b + 256) % 256 % lletres.length]).join('');
  PropertiesService.getScriptProperties().setProperty('codi', JSON.stringify({ resum: resum_(codi), caduca: Date.now() + MINUTS_CODI * 60000, errors: 0 }));
  return `${codi.slice(0, 4)}-${codi.slice(4)}`;
}

function connecta_(codi, nom) {
  return ambPany_(() => {
    const propietats = PropertiesService.getScriptProperties();
    const desat = JSON.parse(propietats.getProperty('codi') || 'null');
    const dolent = { ok: false, error: 'codi', missatge: 'El codi no és vàlid o ha caducat. Torna a entrar per tenir-ne un de nou.' };
    if (!desat || desat.caduca < Date.now()) return dolent;
    if (resum_(codi) !== desat.resum) {
      desat.errors += 1;
      if (desat.errors >= ERRORS_CODI) propietats.deleteProperty('codi'); else propietats.setProperty('codi', JSON.stringify(desat));
      return dolent;
    }
    propietats.deleteProperty('codi');
    const id = Utilities.getUuid().slice(0, 8);
    const secret = resum_(Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid());
    propietats.setProperty(`d_${id}`, JSON.stringify({ resum: resum_(secret), nom: neteja_(nom, 30) || 'Dispositiu', creat: Utilities.formatDate(new Date(), ZONA, 'd/M/yyyy') }));
    return { ok: true, clau: `${id}.${secret}` };
  });
}

function comprovaClau_(clau) {
  const [id, secret] = String(clau || '').split('.');
  if (!/^[0-9a-f]{8}$/.test(id) || !secret) return '';
  const d = JSON.parse(PropertiesService.getScriptProperties().getProperty(`d_${id}`) || 'null');
  return d && d.resum === resum_(secret) ? id : '';
}

function dispositius_() {
  const tot = PropertiesService.getScriptProperties().getProperties();
  return Object.keys(tot).filter((k) => k.startsWith('d_')).map((k) => Object.assign({ id: k.slice(2) }, JSON.parse(tot[k])));
}

// ---------- Full de càlcul ----------

function visible_(missatge) { const e = new Error(missatge); e.visible = true; return e; }

function ambPany_(f) {
  const pany = LockService.getScriptLock();
  if (!pany.tryLock(25000)) throw visible_('Hi ha un altre dispositiu desant. Es tornarà a provar.');
  try { const r = f(); SpreadsheetApp.flush(); return r; } finally { pany.releaseLock(); }
}

/** Crea les pestanyes que faltin. Es pot executar tantes vegades com calgui. */
function prepara() {
  const llibre = SpreadsheetApp.getActiveSpreadsheet();
  if (llibre.getSpreadsheetTimeZone() !== ZONA) { llibre.setSpreadsheetTimeZone(ZONA); llibre.setSpreadsheetLocale('ca_ES'); }
  for (const nom of Object.keys(TAULES)) {
    if (llibre.getSheetByName(nom)) continue;
    const full = llibre.insertSheet(nom);
    const capcalera = TAULES[nom];
    // Tot com a text: així el full no converteix dates, hores ni codis.
    full.getRange(1, 1, full.getMaxRows(), full.getMaxColumns()).setNumberFormat('@');
    full.getRange(1, 1, 1, capcalera.length).setValues([capcalera]).setFontWeight('bold').setBackground('#e6ebfb');
    full.setFrozenRows(1);
    if (nom === 'Config') {
      const local = typeof LOCAL === 'undefined' ? {} : LOCAL;
      afegeix_(nom, CONFIG_INICIAL.map(([k, v]) => [k, local[k] || v]));
    } else full.hideSheet();
  }
  for (const nom of ['Full 1', 'Hoja 1', 'Sheet1']) {
    const sobrer = llibre.getSheetByName(nom);
    if (sobrer && sobrer.getLastRow() === 0) llibre.deleteSheet(sobrer);
  }
}

const full_ = (nom) => {
  const f = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nom);
  if (!f) { prepara(); return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nom); }
  return f;
};

/** Files d'una taula com a objectes, amb el número de fila a _f. */
function llegeix_(nom) {
  const f = full_(nom); const n = f.getLastRow() - 1; const claus = TAULES[nom];
  if (n < 1) return [];
  return f.getRange(2, 1, n, claus.length).getValues().map((fila, i) => {
    const o = { _f: i + 2 };
    claus.forEach((k, j) => { o[k] = text_(fila[j], k); });
    return o;
  }).filter((o) => o[claus[0]] !== '');
}

/** Si algú edita el full a mà, Sheets pot haver convertit una data o una hora: es torna a text. */
function text_(v, clau) {
  if (v instanceof Date) return Utilities.formatDate(v, ZONA, ['inici', 'fi'].includes(clau) && v.getFullYear() < 1950 ? 'HH:mm' : 'yyyy-MM-dd');
  return String(v === null || v === undefined ? '' : v).trim();
}

/** Un text que comença per = es convertiria en fórmula: s'hi posa un espai, que en llegir es treu. */
const segur_ = (v) => { const t = v === null || v === undefined ? '' : String(v); return /^[=+\-@']/.test(t) ? ` ${t}` : t; };
const neteja_ = (v, max) => String(v === null || v === undefined ? '' : v).slice(0, max);

function afegeix_(nom, files) {
  if (!files.length) return;
  const f = full_(nom); const fila = f.getLastRow() + 1; const falten = fila + files.length - 1 - f.getMaxRows();
  if (falten > 0) f.insertRowsAfter(f.getMaxRows(), falten + 200);
  f.getRange(fila, 1, files.length, TAULES[nom].length).setValues(files.map((x) => x.map(segur_)));
}

/** Esborra files (números) agrupant les contigües, de baix a dalt. */
function esborraFiles_(nom, numeros) {
  const f = full_(nom); const ordre = [...numeros].sort((a, b) => b - a);
  for (let i = 0; i < ordre.length;) {
    let j = i; while (j + 1 < ordre.length && ordre[j + 1] === ordre[j] - 1) j++;
    // Un full no es pot quedar sense cap fila sota la capçalera fixada.
    if (j - i + 1 >= f.getMaxRows() - 1) f.insertRowAfter(f.getMaxRows());
    f.deleteRows(ordre[j], j - i + 1);
    i = j + 1;
  }
}

/** Substitueix totes les files d'un document. Primer afegeix i després esborra: si es talla, no es perd res. */
function substitueix_(nom, clau, ids, noves) {
  const velles = llegeix_(nom).filter((x) => ids.has(x[clau])).map((x) => x._f);
  afegeix_(nom, noves);
  if (velles.length) esborraFiles_(nom, velles);
}

function reescriu_(nom, files) {
  const f = full_(nom); const abans = f.getLastRow() - 1; const claus = TAULES[nom];
  const falten = files.length + 1 - f.getMaxRows(); if (falten > 0) f.insertRowsAfter(f.getMaxRows(), falten + 50);
  if (files.length) f.getRange(2, 1, files.length, claus.length).setValues(files.map((x) => x.map(segur_)));
  if (abans > files.length) f.getRange(files.length + 2, 1, abans - files.length, claus.length).clearContent();
}

// ---------- Lectura ----------

const llista_ = (t) => (t ? t.split(',').map((x) => x.trim()).filter(Boolean) : []);

function config_() { return Object.fromEntries(llegeix_('Config').map((x) => [x.clau, x.valor])); }

function llegeixTot_(fresc) {
  const cfg = config_(); const avisos = [];
  if (PropertiesService.getScriptProperties().getProperty('notes_endarrerides')) avisos.push('Les observacions són desades, però les pestanyes de notes del full no estan al dia. Al menú LlibretApp del full, tria «Actualitza les notes».');
  const matricules = {}; const altes = {};
  for (const m of llegeix_('Matricules')) {
    (matricules[m.materia] = matricules[m.materia] || []).push(m.alumne);
    if (alta_(m)) (altes[m.materia] = altes[m.materia] || {})[m.alumne] = alta_(m);
  }
  const frases = {}; for (const f of llegeix_('Frases')) (frases[f.clau] = frases[f.clau] || []).push(f.frase);
  const materies = llegeix_('Materies').map(sensefila_);
  return {
    config: { curs: cfg.curs || '', trimestres: [1, 2, 3].map((n) => ({ n, inici: cfg[`av${n}_inici`], fi: cfg[`av${n}_fi`] })) },
    materies, alumnes: llegeix_('Alumnat').map(sensefila_), matricules, altes, frases,
    horari: llegeix_('Horari').map((h) => ({ dia: Number(h.dia), inici: hora_(h.inici), fi: hora_(h.fi), titol: h.titol })),
    calendari: cfg.calendari_nom ? enMemoria_('calendari', fresc, () => calendari_(cfg), avisos) : null,
    steam: materies.some((m) => m.grup) ? enMemoria_('steam', fresc, () => steam_(cfg), avisos) || {} : {},
    sessions: sessions_(), orals: orals_(), comentaris: comentaris_(), avisos,
    full: SpreadsheetApp.getActiveSpreadsheet().getUrl(),
  };
}

/** Des de quin dia és al grup («des_de», buit si hi és des del principi). Si s'escriu a mà, també val «7/1/2027». */
const alta_ = (m) => (/^\d{4}-\d\d-\d\d$/.test(m.des_de) ? m.des_de : dataSteam_(m.des_de));
const sensefila_ = (o) => { const c = Object.assign({}, o); delete c._f; return c; };
const hora_ = (t) => (/^\d:\d\d$/.test(t) ? `0${t}` : t);

/** Llegir el calendari és lent: es guarda mitja hora. Un error no ha d'impedir treballar. */
function enMemoria_(clau, fresc, f, avisos) {
  const memoria = CacheService.getScriptCache(); const desat = fresc ? null : memoria.get(clau);
  if (desat) return JSON.parse(desat);
  try {
    const v = f(); const t = JSON.stringify(v);
    if (t.length < 95000) memoria.put(clau, t, 1800);
    return v;
  } catch (e) {
    console.error(e); avisos.push(e.visible ? e.message : `No s’ha pogut llegir ${clau === 'steam' ? 'el calendari de STEAM' : 'el Google Calendar'}.`);
    return null;
  }
}

function calendari_(cfg) {
  const calendari = CalendarApp.getCalendarsByName(cfg.calendari_nom)[0];
  if (!calendari) throw visible_(`No trobo el calendari «${cfg.calendari_nom}» al compte de l’escola. Comparteix-l’hi o tria la classe a mà.`);
  const avui = new Date(); const des = new Date(avui.getTime() - 45 * 864e5); const fins = new Date(avui.getTime() + 60 * 864e5);
  const iso = (d) => Utilities.formatDate(d, ZONA, 'yyyy-MM-dd'); const dies = {};
  // Els extrems es llegeixen sencers: un dia a mitges semblaria un dia amb menys classes.
  for (const e of calendari.getEvents(new Date(`${iso(des)}T00:00:00Z`), new Date(`${iso(fins)}T23:59:00Z`))) {
    if (e.isAllDayEvent()) continue;
    const dia = iso(e.getStartTime());
    (dies[dia] = dies[dia] || []).push({ inici: Utilities.formatDate(e.getStartTime(), ZONA, 'HH:mm'), fi: Utilities.formatDate(e.getEndTime(), ZONA, 'HH:mm'), titol: e.getTitle() });
  }
  return { des: iso(new Date(des.getTime() + 864e5)), fins: iso(new Date(fins.getTime() - 864e5)), dies };
}

/** Del full «Calendari - STEAM»: quina ronda (A-E) és cada data i quin grup té el docent a cada ronda. */
function steam_(cfg) {
  if (!cfg.steam_full) throw visible_('Falta l’adreça del calendari de STEAM a la pestanya Config (steam_full).');
  const llibre = SpreadsheetApp.openByUrl(cfg.steam_full);
  const distribucio = llibre.getSheetByName('Distribució').getDataRange().getValues();
  const sessions = llibre.getSheetByName('Sessions').getDataRange().getValues();
  return interpretaSteam_(distribucio, sessions, cfg.steam_docent);
}

function interpretaSteam_(distribucio, sessions, docent) {
  const grupDeRonda = {}; let capcalera = null;
  for (const fila of distribucio) {
    const f = fila.map((x) => String(x).trim());
    if (f[0] === 'Professorat') { capcalera = f.slice(2, 7).every((x) => /^[A-E]$/.test(x)) ? f : null; continue; }
    if (capcalera && f[0] === docent) capcalera.forEach((r, j) => { if (/^[A-E]$/.test(r) && f[j]) grupDeRonda[r] = f[j]; });
  }
  const dates = {}; const inici = sessions.findIndex((f) => f.some((x) => String(x).trim() === 'Sessió'));
  if (inici < 0 || !Object.keys(grupDeRonda).length) throw visible_('No entenc el calendari de STEAM: n’ha canviat el format.');
  sessions[inici].forEach((x, c) => {
    if (String(x).trim() !== 'Sessió' || c === 0) return;
    let ronda = '';
    for (const fila of sessions.slice(inici + 1)) {
      ronda = String(fila[c - 1]).trim() || ronda;
      const d = dataSteam_(fila[c + 1]);
      if (d && grupDeRonda[ronda]) dates[d] = grupDeRonda[ronda];
    }
  });
  return dates;
}

function dataSteam_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, ZONA, 'yyyy-MM-dd');
  const m = String(v).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  return m ? `${m[3].length === 2 ? '20' : ''}${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
}

function sessions_() {
  const tot = {};
  for (const s of llegeix_('Sessions')) {
    tot[s.id] = { id: s.id, data: s.data, inici: hora_(s.inici), fi: hora_(s.fi), materia: s.materia, criteris: llista_(s.criteris), abast: s.abast ? llista_(s.abast).filter((x) => x !== '-') : null, absents: llista_(s.absents), nota: s.nota, tancada: s.tancada === 'sí', modificat: Number(s.modificat) || 0, obs: {} };
  }
  for (const o of llegeix_('Observacions')) {
    const s = tot[o.sessio]; if (!s) continue;
    (s.obs[o.alumne] = s.obs[o.alumne] || {})[o.criteri] = o.criteri === 'nota' ? o.valor : Number(o.valor) || 1;
  }
  return tot;
}

function orals_() {
  const tot = {};
  for (const o of llegeix_('Orals')) {
    const d = tot[o.id] = tot[o.id] || { id: o.id, data: o.data, materia: o.materia, tema: o.tema, disseny: Number(o.disseny) || 0, continguts: Number(o.continguts) || 0, nota: o.nota_grup, modificat: Number(o.modificat) || 0, grup: Number(o.grup) || 0, alumnes: {} };
    d.alumnes[o.alumne] = { preparacio: Number(o.preparacio) || 0, continguts: Number(o.continguts_propi) || 0, domini: Number(o.domini) || 0, didactica: Number(o.didactica) || 0, nota: o.nota };
  }
  return tot;
}

function comentaris_() {
  const tot = {};
  for (const c of llegeix_('Comentaris')) tot[c.id] = { id: c.id, alumne: c.alumne, materia: c.materia, trimestre: Number(c.avaluacio), text: c.text, revisat: c.revisat === 'sí', modificat: Number(c.modificat) || 0 };
  return tot;
}

// ---------- Escriptura ----------

const ID_ = /^[\w:-]{1,90}$/;

function desa_(canvis) {
  if (!Array.isArray(canvis) || canvis.length > 60) throw visible_('Els canvis no tenen el format esperat.');
  const noms = Object.fromEntries(llegeix_('Alumnat').map((a) => [a.id, `${a.nom} ${a.cognoms}`]));
  const guanyen = [];
  const deTipus = (t) => canvis.filter((c) => c.tipus === t && ID_.test(c.id));
  /** Si al full hi ha una versió més nova d'un altre dispositiu, mana la del full. */
  const nous = (tipus, actuals) => deTipus(tipus).filter((c) => {
    const vell = actuals[c.id]; const quan = c.doc ? Number(c.doc.modificat) : Number(c.quan);
    if (vell && vell.modificat > quan) { guanyen.push({ tipus, id: c.id, doc: vell }); return false; }
    return true;
  });
  const ids = (l) => new Set(l.map((c) => c.id));

  if (deTipus('sessio').length) {
    const l = nous('sessio', sessions_()); const docs = l.map((c) => c.doc).filter(Boolean);
    const obs = []; for (const s of docs) for (const [a, o] of Object.entries(s.obs || {})) for (const [k, v] of Object.entries(o)) obs.push([s.id, s.data, s.materia, a, noms[a] || '', neteja_(k, 20), neteja_(v, 2000)]);
    substitueix_('Observacions', 'sessio', ids(l), obs);
    substitueix_('Sessions', 'id', ids(l), docs.map((s) => [s.id, s.data, s.inici, s.fi, s.materia, (s.criteris || []).join(','), s.abast ? s.abast.join(',') || '-' : '', (s.absents || []).join(','), neteja_(s.nota, 4000), s.tancada ? 'sí' : 'no', s.modificat]));
  }
  if (deTipus('oral').length) {
    const l = nous('oral', orals_()); const files = [];
    for (const { doc: o } of l) if (o) for (const [a, x] of Object.entries(o.alumnes)) files.push([o.id, o.data, o.materia, neteja_(o.tema, 200), o.disseny || '', o.continguts || '', neteja_(o.nota, 4000), a, noms[a] || '', x.preparacio || '', x.domini || '', neteja_(x.nota, 2000), o.modificat, Number(o.grup) || '', x.continguts || '', x.didactica || '']);
    substitueix_('Orals', 'id', ids(l), files);
  }
  if (deTipus('comentari').length) {
    const l = nous('comentari', comentaris_());
    substitueix_('Comentaris', 'id', ids(l), l.map((c) => c.doc).filter(Boolean).map((c) => [c.id, c.alumne, noms[c.alumne] || '', c.materia, c.trimestre, neteja_(c.text, 8000), c.revisat ? 'sí' : 'no', c.modificat]));
  }
  actualitza_('Alumnat', deTipus('alumne'));
  actualitza_('Materies', deTipus('materia'));
  for (const c of deTipus('frases')) {
    const files = []; for (const [k, l] of Object.entries(c.doc || {})) for (const f of l) files.push([neteja_(k, 40), neteja_(f, 500)]);
    reescriu_('Frases', files);
  }
  for (const c of deTipus('config')) {
    const nova = {}; for (const t of c.doc.trimestres) { nova[`av${Number(t.n)}_inici`] = neteja_(t.inici, 10); nova[`av${Number(t.n)}_fi`] = neteja_(t.fi, 10); }
    reescriu_('Config', llegeix_('Config').map((x) => [x.clau, x.clau in nova ? nova[x.clau] : x.valor]));
  }
  if (['sessio', 'oral', 'alumne', 'materia', 'config'].some((t) => deTipus(t).length)) refesResums_();
  return { ok: true, guanyen };
}

function actualitza_(nom, canvis) {
  if (!canvis.length) return;
  const files = llegeix_(nom); const claus = TAULES[nom];
  for (const c of canvis) {
    const fila = files.find((x) => x.id === c.id);
    if (fila && c.doc) full_(nom).getRange(fila._f, 1, 1, claus.length).setValues([claus.map((k) => segur_(k === 'id' ? c.id : neteja_(c.doc[k], 200)))]);
  }
}

function importa_(p) {
  const be = (l) => Array.isArray(l) && l.length > 0 && l.length < 2000 && l.every((x) => x && ID_.test(x.id));
  if (!be(p.alumnes) || !be(p.materies) || !p.matricules) throw visible_('La importació no té el format esperat.');
  const files = (nom, l) => l.map((x) => TAULES[nom].map((k) => neteja_(x[k], 200)));
  const noms = Object.fromEntries(p.alumnes.map((a) => [a.id, `${a.nom} ${a.cognoms}`]));
  reescriu_('Alumnat', files('Alumnat', p.alumnes));
  reescriu_('Materies', files('Materies', p.materies));
  completaCapcaleres_();
  const altes = altes_(p.matricules); const m = []; for (const [mat, l] of Object.entries(p.matricules)) for (const a of l) m.push([mat, a, noms[a] || '', altes(mat, a)]);
  reescriu_('Matricules', m);
  // La plantilla porta també l'horari setmanal i la configuració del curs.
  if (Array.isArray(p.horari)) reescriu_('Horari', p.horari.slice(0, 200).map((h) => [Number(h.dia) || '', neteja_(h.inici, 5), neteja_(h.fi, 5), neteja_(h.titol, 200)]));
  if (p.config) {
    const nova = {}; if (typeof p.config.calendari_nom === 'string') nova.calendari_nom = neteja_(p.config.calendari_nom, 200); if (p.config.curs) nova.curs = neteja_(p.config.curs, 40);
    for (const t of p.config.trimestres || []) { nova[`av${Number(t.n)}_inici`] = neteja_(t.inici, 10); nova[`av${Number(t.n)}_fi`] = neteja_(t.fi, 10); }
    reescriu_('Config', llegeix_('Config').map((x) => [x.clau, x.clau in nova ? nova[x.clau] : x.valor])); CacheService.getScriptCache().remove('calendari');
  }
  refesResums_();
  return { ok: true };
}

/**
 * Data d'alta de cada alumne en tornar a importar les llistes: qui ja hi era conserva la seva i qui s'afegeix a un grup amb sessions fetes hi entra avui.
 * Les dates dels que en surten es guarden: si era un error de l'Excel, en tornar a posar-los recuperen la que tenien.
 */
function altes_(noves) {
  const propietats = PropertiesService.getScriptProperties(); const baixes = JSON.parse(propietats.getProperty('baixes') || '{}'); const k = (mat, a) => `${mat}|${a}`;
  const abans = {}; const grups = new Set(); for (const m of llegeix_('Matricules')) { abans[k(m.materia, m.alumne)] = alta_(m); grups.add(m.materia); }
  const avui = Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd'); const ambSessions = new Set(llegeix_('Sessions').filter((s) => s.data < avui).map((s) => s.materia));
  const ara = new Set([].concat(...Object.entries(noves).map(([mat, l]) => l.map((a) => k(mat, a)))));
  const dates = Object.assign({}, baixes, abans);
  const fora = Object.entries(dates).filter(([x]) => !ara.has(x)).slice(-150);
  propietats.setProperty('baixes', JSON.stringify(Object.fromEntries(fora)));
  return (mat, a) => (k(mat, a) in dates ? dates[k(mat, a)] : grups.has(mat) && ambSessions.has(mat) ? avui : '');
}

// ---------- Pestanyes de notes ----------

/** Des del menú del full: refà totes les pestanyes, també després de canviar a mà la pestanya Config. */
function actualitzaResums() {
  prepara();
  const falten = ambPany_(() => { completaCapcaleres_(); criteris_(); const n = resums_(true); marcaResums_(!n); return n; });
  SpreadsheetApp.getActiveSpreadsheet().toast(falten ? `Falten ${falten} pestanyes: torna-ho a executar.` : 'Les notes estan al dia.', 'LlibretApp');
}

/** Si una versió nova afegeix columnes al final d'una taula, n'escriu els títols que falten. */
function completaCapcaleres_() {
  for (const [nom, claus] of Object.entries(TAULES)) {
    const r = full_(nom).getRange(1, 1, 1, claus.length);
    if (r.getValues()[0].some((x, j) => x !== claus[j])) r.setValues([claus]).setFontWeight('bold').setBackground('#e6ebfb');
  }
}

/** Les observacions ja són desades: un problema amb les pestanyes no ha de fer creure a l'app que s'han perdut. */
function refesResums_() { let be = false; try { be = !resums_(false); } catch (e) { console.error(e && e.stack ? e.stack : e); } marcaResums_(be); }
/** Si les pestanyes de notes no s'han pogut refer, l'app ho diu a «Avui» fins que tornin a estar al dia. */
function marcaResums_(be) {
  const p = PropertiesService.getScriptProperties(); const hiEra = Boolean(p.getProperty('notes_endarrerides'));
  if (be && hiEra) p.deleteProperty('notes_endarrerides'); else if (!be && !hiEra) p.setProperty('notes_endarrerides', '1');
}

const taulesNotes_ = () => calculaNotes_(config_(), llegeix_('Alumnat'), llegeix_('Materies'), llegeix_('Matricules'), Object.values(sessions_()), Object.values(orals_()));

/**
 * Només toca les pestanyes que han canviat. A «pestanyes» hi ha, per a cada avaluació i matèria, l'identificador del full (g) i
 * l'empremta de l'últim contingut (h); així, si es canvia el codi d'una matèria, la pestanya canvia de nom.
 * Crear-les és lent: mentre l'app espera, se'n creen durant 20 segons com a màxim i la resta queda per a la vegada següent.
 */
function resums_(tot) {
  const fins = Date.now() + (tot ? 240000 : 20000); const llibre = SpreadsheetApp.getActiveSpreadsheet();
  const propietats = PropertiesService.getScriptProperties(); const desat = JSON.parse(propietats.getProperty('pestanyes') || '{}');
  const fulls = new Map(llibre.getSheets().map((f) => [f.getSheetId(), f])); const noms = new Map([...fulls.values()].map((f) => [f.getName(), f]));
  let model = Object.values(desat).map((d) => fulls.get(d.g)).find(Boolean); let anterior = null; let falten = 0; const maqueta = tot && propietats.getProperty('estil') !== ESTIL;
  for (const t of taulesNotes_()) {
    let f = (desat[t.clau] && fulls.get(desat[t.clau].g)) || noms.get(t.pestanya); const empremta = resum_(JSON.stringify([t.pestanya, t.titol, t.files])).slice(0, 12);
    if (!f) {
      if (Date.now() > fins) { falten += 1; continue; }
      f = creaPestanya_(llibre, t, anterior ? anterior.getIndex() : 0, model); desat[t.clau] = null;
    }
    model = model || f; anterior = f;
    if (tot || !desat[t.clau] || desat[t.clau].g !== f.getSheetId() || desat[t.clau].h !== empremta) {
      if (maqueta || f.getMaxColumns() !== COLUMNES) { if (Date.now() > fins) { falten += 1; continue; } estructura_(f); }
      if (f.getName() !== t.pestanya && !noms.has(t.pestanya)) f.setName(t.pestanya);
      escriuPestanya_(f, t);
      desat[t.clau] = { g: f.getSheetId(), h: empremta }; propietats.setProperty('pestanyes', JSON.stringify(desat));
    }
  }
  if (maqueta && !falten) propietats.setProperty('estil', ESTIL);
  return falten;
}

function creaPestanya_(llibre, t, posicio, model) {
  const f = model ? llibre.insertSheet(t.pestanya, posicio, { template: model }) : llibre.insertSheet(t.pestanya, posicio);
  if (f.getMaxColumns() !== COLUMNES) estructura_(f);
  return f;
}

/** Columnes, títols i colors d'una pestanya nova, o d'una que ja hi era quan s'afegeix o es treu un aspecte. */
function estructura_(f) {
  f.showColumns(1, f.getMaxColumns()); f.getRange(1, 1, 1, f.getMaxColumns()).breakApart();
  const sobren = f.getMaxColumns() - COLUMNES;
  if (sobren > 0) f.deleteColumns(COLUMNES + 1, sobren); else if (sobren < 0) f.insertColumnsAfter(f.getMaxColumns(), -sobren);
  if (f.getMaxRows() > FILES_NOTES * 2) f.deleteRows(FILES_NOTES + 1, f.getMaxRows() - FILES_NOTES);
  const files = f.getMaxRows(); const n = COLUMNES;
  f.getRange(1, 1, 1, n).setValues([Array(n).fill('')]).clearNote();
  f.getRange(1, 1, files, n).setFontFamily('Figtree').setFontSize(10).setVerticalAlignment('middle').setBorder(false, false, false, false, false, false);
  f.getRange(1, 2, files, n - 1).setHorizontalAlignment('center');
  f.getRange(1, 1, 1, n).setFontWeight('bold').setFontColor('#ffffff').setWrap(true);
  f.getRange(2, 1, 1, n).setValues([ambFranges_(CAP_NOTES)]).setFontWeight('bold').setFontColor('#1b2540').setWrap(true)
    .setNotes([ambFranges_(CAP_NOTES.map((_, j) => (ASPECTES[j - 3] ? NOTES_ASPECTE[ASPECTES[j - 3][2]] : j ? '' : 'Aquesta pestanya es calcula sola: els canvis que hi facis a mà es perden.')))]);
  f.getRange(3, 1, files - 2, 1).setNumberFormat('@').setFontWeight('bold'); f.getRange(3, 2, files - 2, n - 1).setNumberFormat('0').setFontColor('#56617c');
  // Sense protecció, ni que sigui només d'avís: Sheets demanaria confirmació cada vegada que es plega un bloc.
  for (const tipus of ['SHEET', 'RANGE']) for (const p of f.getProtections(SpreadsheetApp.ProtectionType[tipus])) if (p.getDescription() === 'L’app refà aquesta pestanya cada vegada que desa') p.remove();
  f.setFrozenRows(2); f.setFrozenColumns(1); f.setRowHeights(1, 2, 38); f.setColumnWidths(1, 1, 190); f.setColumnWidths(2, n - 1, 88);
  // Els grups es refan de zero, amb el botó a la franja de davant.
  f.setColumnGroupControlPosition(SpreadsheetApp.GroupControlTogglePosition.BEFORE); f.getRange(1, 2, 1, n - 1).shiftColumnGroupDepth(-1);
  for (const b of BLOCS) {
    const [fort, suau] = b.colors;
    f.getRange(1, b.franja, 2, 1).setBackground(fort); f.getRange(3, b.franja, files - 2, 1).setBackground(suau); f.setColumnWidths(b.franja, 1, 22);
    f.getRange(1, b.columna, 1, b.n).merge().setBackground(fort); f.getRange(1, b.columna).setValue(b.titol); f.getRange(2, b.columna, 1, b.n).setBackground(suau);
    f.getRange(1, b.columna, 1, b.n).shiftColumnGroupDepth(1);
  }
  const notes = [f.getRange(3, BLOCS[1].columna, files - 2, AULA), f.getRange(3, BLOCS[2].columna, files - 2, ASPECTES.length - AULA)];
  for (const r of notes) r.setNumberFormat('0.0').setFontColor('#1b2540');
  const color = (de, fins, fons) => SpreadsheetApp.newConditionalFormatRule().whenNumberBetween(de, fins).setBackground(fons).setRanges(notes).build();
  f.setConditionalFormatRules([color(0.01, 1.499, '#f8d0c8'), color(1.5, 2.499, '#fbe7b8'), color(2.5, 3.499, '#dcefd9'), color(3.5, 4, '#a9dcbd')]);
}

function escriuPestanya_(f, t) {
  const falten = t.files.length + 2 - f.getMaxRows(); if (falten > 0) f.insertRowsAfter(f.getMaxRows(), falten);
  const [fort, suau] = COLORS_AV[t.av]; f.setTabColor(fort); f.getRange(1, 1).setBackground(fort).setValue(t.titol); f.getRange(2, 1).setBackground(suau);
  // S'escriu tot d'un cop, amb files buides al final: si hi havia més alumnes, els que sobren desapareixen.
  const buides = Array.from({ length: f.getMaxRows() - 2 - t.files.length }, () => Array(COLUMNES).fill(''));
  f.getRange(3, 1, t.files.length + buides.length, COLUMNES).setValues(t.files.map(ambFranges_).concat(buides));
}

/** «Aya B.»: nom de pila i inicial del primer cognom. Si a la llista n'hi ha dos d'iguals, s'hi afegeixen lletres: «Aya Be.», «Aya Bo.». */
function nomsAbreujats_(alumnes) {
  // «Marc A.» amb la inicial d'un segon nom: només se'n queda «Marc».
  const nets = alumnes.map((a) => ({ id: a.id, nom: a.nom.trim().replace(/(\s+\p{L}\.?)+$/u, ''), cognoms: a.cognoms.trim() }));
  const amb = (a, k) => (a.cognoms ? `${a.nom} ${a.cognoms.slice(0, k).trim()}.` : a.nom);
  const noms = {}; const usats = {};
  for (const a of nets) {
    const altres = nets.filter((b) => b !== a && b.nom.toLowerCase() === a.nom.toLowerCase()); let k = 1;
    while (k < a.cognoms.length && altres.some((b) => amb(b, k).toLowerCase() === amb(a, k).toLowerCase())) k += 1;
    let nom = amb(a, k); usats[nom] = (usats[nom] || 0) + 1; if (usats[nom] > 1) nom += ` (${usats[nom]})`;
    noms[a.id] = nom;
  }
  return noms;
}

/**
 * Una taula per avaluació i matèria: [{ clau, av, pestanya, titol, materia, ids, files, escrites, poques, evolucio }].
 * `escrites` són les notes de text de cada alumne,
 * `poques`, els aspectes d'aula amb massa poques sessions per treure'n res, i `evolucio`, els que milloren (1) o empitjoren (-1).
 * Mateixes regles que js/domini.js: en una sessió tancada, qui no té marca compta com a bé; en una d'oberta només compten els aspectes marcats.
 */
function calculaNotes_(cfg, alumnes, materies, matricules, sessions, orals) {
  const inicial = Object.fromEntries(CONFIG_INICIAL);
  const punts = (k) => { const v = parseFloat(String(cfg[`nota_${k}`] || '').replace(',', '.')); return isNaN(v) ? Number(inicial[`nota_${k}`]) : v; };
  const E = { net: punts('sense_incidencia'), incidencia: punts('incidencia'), resta: punts('resta_avis'), escala: [0, punts('fluix'), punts('be'), punts('molt_be')], oral: [0, punts('NA'), punts('AS'), punts('AN'), punts('AE')] };
  const periodes = [1, 2, 3].map((n) => ({ inici: cfg[`av${n}_inici`], fi: cfg[`av${n}_fi`] }));
  const avaluacio = (data) => {
    const dins = periodes.findIndex((p) => data >= p.inici && data <= p.fi); if (dins >= 0) return dins;
    return Math.max(0, periodes.filter((p) => data >= p.inici).length - 1);
  };
  const llistes = {}; for (const m of matricules) (llistes[m.materia] = llistes[m.materia] || new Map()).set(m.alumne, alta_(m));
  const comptes = {};
  const compte = (av, materia, alumne) => { const k = `${av}|${materia}|${alumne}`; return (comptes[k] = comptes[k] || { sessions: 0, absencies: 0, orals: 0, valors: {}, escrites: [], punts: {} }); };
  const suma = (c, aspecte, valor) => { (c.valors[aspecte] = c.valors[aspecte] || []).push(valor); };

  for (const s of [...sessions].sort((x, y) => (x.data + x.inici).localeCompare(y.data + y.inici))) {
    for (const [a, o] of Object.entries(s.obs)) if (o.nota) compte(avaluacio(s.data), s.materia, a).escrites.push([s.data, o.nota]);
    const av = avaluacio(s.data); const marcats = new Set([].concat(...Object.values(s.obs).map((o) => Object.keys(o))));
    const valids = ASPECTES.filter(([id, , tipus]) => ['si', 'compta', 'escala'].includes(tipus) && s.criteris.includes(id) && (s.tancada || marcats.has(id)));
    // Qui es va incorporar després no hi era.
    const hiEren = [...(llistes[s.materia] || [])].filter(([, desDe]) => s.data >= desDe).map(([a]) => a);
    for (const a of new Set([...hiEren, ...Object.keys(s.obs), ...s.absents])) {
      if (s.absents.includes(a)) { compte(av, s.materia, a).absencies += 1; continue; }
      if ((s.abast && !s.abast.includes(a) && !s.obs[a]) || !valids.length) continue;
      const obs = s.obs[a] || {}; const c = compte(av, s.materia, a);
      c.sessions += 1;
      for (const [id, , tipus] of valids) {
        const v = Number(obs[id]) || 0; (c.punts[id] = c.punts[id] || []).push(tipus === 'escala' ? (v || 2) - 2 : v ? -1 : 0);
        suma(c, id, tipus === 'escala' ? E.escala[v || 2] : tipus === 'compta' ? Math.max(E.incidencia, E.net - v * E.resta) : v ? E.incidencia : E.net);
      }
    }
  }
  const teNivells = (x) => ASPECTES.some(([id, , tipus]) => ['propi', 'mixt'].includes(tipus) && x[id]);
  for (const o of orals) for (const [a, propi] of Object.entries(o.alumnes)) {
    if (propi.nota) compte(avaluacio(o.data), o.materia, a).escrites.push([o.data, `(exposició oral) ${propi.nota}`]);
    // Sense cap nivell propi mentre que algun company sí que en té: no va exposar i la nota del grup no li compta.
    if (!teNivells(propi) && Object.values(o.alumnes).some(teNivells)) continue;
    // En els mixtos compta la mitjana entre la nota del grup i la de l'alumne; si només n'hi ha una, aquella.
    const valors = ASPECTES.map(([id, , tipus]) => [id, [['grup', 'mixt'].includes(tipus) && o[id], ['propi', 'mixt'].includes(tipus) && propi[id]].filter(Boolean)]).filter((x) => x[1].length);
    if (!valors.length) continue;
    const c = compte(avaluacio(o.data), o.materia, a); c.orals += 1;
    for (const [id, l] of valors) suma(c, id, l.reduce((x, v) => x + E.oral[v], 0) / l.length);
  }

  const ordenats = [...alumnes].sort((a, b) => a.cognoms.localeCompare(b.cognoms, 'ca') || a.nom.localeCompare(b.nom, 'ca'));
  const mitjana = (l) => (l ? Math.round(l.reduce((x, y) => x + y, 0) / l.length * 100) / 100 : '');
  const usades = new Set();
  return [].concat(...periodes.map((_, av) => materies.map((m) => {
    const grup = ordenats.filter((a) => (llistes[m.id] && llistes[m.id].has(a.id)) || comptes[`${av}|${m.id}|${a.id}`]); const noms = nomsAbreujats_(grup);
    let pestanya = `${av + 1}a ${(m.curt || m.nom || m.id).replace(/^STEAM /, '')}`; if (usades.has(pestanya)) pestanya += ` (${m.id})`; usades.add(pestanya);
    return {
      clau: `${av}|${m.id}`, av, pestanya, materia: m, titol: `${m.nom} · ${av + 1}a avaluació`, ids: grup.map((a) => a.id),
      escrites: grup.map((a) => { const c = comptes[`${av}|${m.id}|${a.id}`]; return c ? c.escrites.sort((x, y) => x[0].localeCompare(y[0])).map((x) => x[1]) : []; }),
      evolucio: grup.map((a) => { const c = comptes[`${av}|${m.id}|${a.id}`]; return c ? Object.keys(c.punts).map((id) => [id, evolucio_(c.punts[id])]).filter((x) => x[1]) : []; }),
      poques: grup.map((a) => { const c = comptes[`${av}|${m.id}|${a.id}`]; return ASPECTES.slice(0, AULA).map((x) => x[0]).filter((id) => !c || (c.valors[id] || []).length < MINIM_SESSIONS); }),
      files: grup.map((a) => {
        const c = comptes[`${av}|${m.id}|${a.id}`] || { sessions: 0, absencies: 0, orals: 0, valors: {} };
        return [segur_(noms[a.id]), c.sessions || '', c.sessions || c.absencies ? c.absencies : ''].concat(ASPECTES.map(([id]) => mitjana(c.valors[id])), [c.orals || '']);
      }),
    };
  })));
}

// ---------- Observacions amb IA ----------
// Anada: criteris + notes, amb un codi per alumne. Tornada: la resposta es reparteix i es desa com a esborrany a «Comentaris».

const CAP_CRITERIS = ['id', 'Matèria', 'Què hi valoro', 'Treballat a la 1a avaluació', 'Treballat a la 2a avaluació', 'Treballat a la 3a avaluació'];

/** Pestanya «Criteris»: les normes comunes (fila «normes») i una fila per matèria. Es crea si falta i s'hi afegeixen les matèries noves; el que hi ha escrit no es toca. */
function criteris_() {
  const llibre = SpreadsheetApp.getActiveSpreadsheet(); let f = llibre.getSheetByName('Criteris'); const n = CAP_CRITERIS.length; const materies = llegeix_('Materies');
  if (!f) {
    const obert = llibre.getActiveSheet(); f = llibre.insertSheet('Criteris', 0); llibre.setActiveSheet(obert);
    f.deleteColumns(n + 1, f.getMaxColumns() - n); f.deleteRows(61, f.getMaxRows() - 60);
    f.getRange(1, 1, 60, n).setNumberFormat('@').setFontFamily('Figtree').setFontSize(10).setVerticalAlignment('top').setWrap(true);
    f.getRange(1, 1, 3, n).setValues([['', 'Criteris per a les observacions amb IA', '', '', '', ''], ['normes', 'Normes comunes', segur_(config_().indicacions_ia || INDICACIONS_IA), '', '', ''], CAP_CRITERIS]);
    f.getRange(1, 1, 1, n).setBackground('#1b2540').setFontColor('#ffffff').setFontWeight('bold').setFontSize(12).setWrap(false).setVerticalAlignment('middle');
    f.getRange(2, 3, 1, n - 2).merge(); f.getRange(2, 2, 1, n - 1).setBackground('#fff8e6');
    f.getRange(3, 1, 1, n).setBackground('#d6e0fb').setFontWeight('bold').setVerticalAlignment('middle'); f.getRange(1, 2, 60, 1).setFontWeight('bold');
    f.setRowHeights(1, 1, 38); f.setColumnWidths(2, 1, 190); f.setColumnWidths(3, 1, 380); f.setColumnWidths(4, 3, 250);
    f.setFrozenRows(3); f.hideColumns(1); f.setTabColor('#1b2540');
  }
  const files = () => f.getRange(1, 1, Math.max(1, f.getLastRow()), n).getValues().map((x) => x.map((v) => text_(v)));
  let hiHa = files(); const noves = materies.filter((m) => !hiHa.some((x) => x[0] === m.id));
  if (noves.length) {
    const fila = f.getLastRow() + 1; const falten = fila + noves.length - 1 - f.getMaxRows(); if (falten > 0) f.insertRowsAfter(f.getMaxRows(), falten);
    f.getRange(fila, 1, noves.length, 2).setValues(noves.map((m) => [m.id, segur_(m.nom)])); hiHa = files();
  }
  const normes = hiHa.find((x) => x[0] === 'normes');
  return { full: f, normes: (normes && normes[2]) || INDICACIONS_IA, fila: (id) => hiHa.findIndex((x) => x[0] === id) + 1, de: (id) => hiHa.find((x) => x[0] === id) || CAP_CRITERIS.map(() => '') };
}

/** Obre el quadre de la pestanya de notes que es mira. */
function mostraTextIA() {
  const ui = SpreadsheetApp.getUi(); const g = SpreadsheetApp.getActiveSheet().getSheetId();
  const desat = JSON.parse(PropertiesService.getScriptProperties().getProperty('pestanyes') || '{}'); const clau = Object.keys(desat).find((k) => desat[k].g === g);
  const t = clau && taulesNotes_().find((x) => x.clau === clau);
  if (!t) { ui.alert('Obre una pestanya de notes', 'Ves a la pestanya de la matèria i l’avaluació que vulguis (per exemple, «1a Soc3») i torna-ho a triar.', ui.ButtonSet.OK); return; }
  const p = HtmlService.createTemplateFromFile('IA');
  const pas = resum_(Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid()); CacheService.getScriptCache().put(`quadre_${resum_(pas)}`, clau, 21600);
  p.dades = JSON.stringify(Object.assign(ambPany_(() => textIA_(t, criteris_(), llegeix_('Alumnat'))), { pas, url: URL_DADES })).replace(/</g, '\\u003c');
  ui.showModalDialog(p.evaluate().setWidth(820).setHeight(620), `Observacions amb IA · ${t.titol}`);
}

/**
 * Crides del quadre. No van per google.script.run perquè, amb dos comptes de Google oberts al navegador, s'executaria amb el principal i
 * no amb el del full. En obrir-lo es crea una clau que dura sis hores i només val per a aquella pestanya.
 */
function quadre_(p) {
  const clau = CacheService.getScriptCache().get(`quadre_${resum_(String(p.pas || ''))}`);
  if (!clau) return { ok: false, error: 'clau', missatge: 'El quadre ha caducat. Tanca’l i torna’l a obrir.' };
  if (p.que === 'treballat') return { ok: desaTreballat_(clau, p.text) };
  if (p.que === 'resposta') return Object.assign({ ok: true }, reparteixResposta_(clau, p.text, Boolean(p.desa)));
  throw visible_('Operació desconeguda.');
}

const prefixCodi_ = (t) => t.pestanya.replace(/[^\p{L}\p{N}]/gu, '');

/**
 * «2aSoc4-07»: el codi d'un alumne en una pestanya. No canvia mai encara que la llista creixi, perquè una resposta que s'enganxa
 * més tard no vagi a parar a algú altre, i porta el nom de la pestanya perquè no es barregin matèries.
 */
function codis_(t) {
  const p = PropertiesService.getScriptProperties(); const k = `codis_${t.clau}`; const ids = JSON.parse(p.getProperty(k) || '[]'); const nous = t.ids.filter((id) => !ids.includes(id));
  if (nous.length) { ids.push(...nous); p.setProperty(k, JSON.stringify(ids)); }
  return Object.fromEntries(ids.map((id, i) => [id, `${prefixCodi_(t)}-${String(i + 1).padStart(2, '0')}`]));
}

/** La mateixa regla que `evolucio` a js/domini.js: compara la primera meitat de les sessions amb la segona. */
function evolucio_(punts) {
  const m = Math.floor(punts.length / 2); if (punts.length < MINIM_EVOLUCIO) return 0;
  const suma = (l) => l.reduce((x, y) => x + y, 0); const canvi = suma(punts.slice(-m)) - suma(punts.slice(0, m));
  const mitjana = suma(punts) / punts.length; const variacio = Math.sqrt(suma(punts.map((x) => (x - mitjana) ** 2)));
  return Math.abs(canvi) >= Math.max(3, m * 0.25, variacio * 2.4) ? Math.sign(canvi) : 0;
}
const textEvolucio_ = (l) => [[1, 'millora'], [-1, 'empitjora']].map(([signe, verb]) => [verb, l.filter((x) => x[1] === signe).map(([id]) => ASPECTES.find((a) => a[0] === id)[1])]).filter((x) => x[1].length).map(([verb, noms]) => `${verb}: ${noms.join(', ')}`).join('; ');

/** Les notes d'un alumne que es poden passar a la IA, en l'ordre d'ASPECTES: sense les d'aula que surten de massa poques sessions. */
const notesIA_ = (t, i) => ASPECTES.map(([id], j) => (t.poques[i].includes(id) ? '' : t.files[i][j + 3]));
const prouDades_ = (t, i) => notesIA_(t, i).some((v) => v !== '');

/** Les parts del text. El quadre hi posa al mig què s'ha treballat i, si es demana, les notes escrites. Qui no té cap dada no hi surt. */
function textIA_(t, criteris, alumnat) {
  const num = (v) => (v === '' ? '–' : typeof v === 'number' && v % 1 ? v.toFixed(1).replace('.', ',') : String(v));
  const per = Object.fromEntries(alumnat.map((a) => [a.id, a])); const codis = codis_(t); const article = (id) => (per[id] && ['el', 'la'].includes(per[id].article) ? per[id].article : '');
  const tots = t.files.map((f, i) => ({ f: notesIA_(t, i), id: t.ids[i], nom: f[0].trim(), escrites: t.escrites[i], evolucio: textEvolucio_(t.evolucio[i]), prou: prouDades_(t, i) })); const amb = tots.filter((x) => x.prou);
  // Les columnes sense cap dada en tot el grup només farien nosa.
  const columnes = ASPECTES.map((a, j) => ({ a, j })).filter(({ j }) => amb.some(({ f }) => f[j] !== ''));
  const evoluciona = amb.some((x) => x.evolucio);
  const ratlla = (l) => `| ${l.join(' | ')} |`; const cap = ['Codi', 'Article'].concat(columnes.map(({ a }) => a[1]), evoluciona ? ['Evolució'] : []); const fila = criteris.de(t.materia.id);
  const taula = [ratlla(cap), ratlla(cap.map(() => '---'))].concat(amb.map(({ f, id, evolucio }) => ratlla([codis[id], article(id) || '–'].concat(columnes.map(({ j }) => num(f[j])), evoluciona ? [evolucio || '–'] : []))));
  const escrites = amb.filter((x) => x.escrites.length).map((x) => `- ${codis[x.id]}: ${x.escrites.map((e) => amagaNoms_(e, alumnat, x.id)).join(' / ')}`); const exemple = amb.length ? codis[amb[0].id] : '';
  return {
    clau: t.clau, materia: t.materia.nom, av: t.av + 1, alumnes: amb.length, sense: tots.filter((x) => !amb.includes(x)).map((x) => x.nom), senseArticle: amb.filter((x) => !article(x.id)).length,
    valoro: Boolean(fila[2]), treballat: fila[3 + t.av], escrites: escrites.length ? `NOTES DEL DOCENT\nObservacions preses a classe. Aprofita-les per personalitzar, sense copiar-les.\n${escrites.join('\n')}\n\n` : '',
    abans: `Escriu l’observació del butlletí de cada alumne de ${t.titol.replace(' · ', ' (')}).\n\nNORMES\n${criteris.normes}\n\n${fila[2] ? `QUÈ ES VALORA EN AQUESTA MATÈRIA\n${fila[2]}\n\n` : ''}`,
    mig: `COM ES LLEGEIXEN LES NOTES\nVan de l’1 al 4: 1 és no assolit, 2 assolit satisfactori, 3 assolit notable i 4 assolit excel·lent. Cada nota és la mitjana de l’avaluació. Un guió vol dir que no hi ha prou dades: no en parlis.\n${columnes.map(({ a }) => `- ${a[1]}: ${a[3]}.`).join('\n')}${evoluciona ? '\n- Evolució: què ha canviat clarament entre la primera meitat de l’avaluació i la segona. Digues-ho: reconeix la millora o, si empitjora, anima a recuperar la constància del principi. Amb un guió, no parlis d’evolució.' : ''}\n\nNOTES\n${taula.join('\n')}\n\n`,
    resposta: `RESPOSTA\n- Una línia per alumne, en el mateix ordre: el codi tal com surt a la taula, dos punts i l’observació.\n- No saps com es diuen. Quan hagis d’anomenar l’alumne, escriu {nom}, sense article: el nom s’hi posarà després. Per exemple: «${exemple}: {nom} treballa amb constància. A {nom} li convé…».\n- L’article (el, la) t’indica el gènere. Si hi ha un guió, evita les paraules que en marquin.\n- No hi afegeixis res més: ni títols, ni comentaris, ni format.`,
  };
}

/** Treu els noms coneguts d'una nota escrita: el de l'alumne passa a {nom} i els altres, a «un altre alumne». Sobrenoms i errades s'escapen: cal repassar-ho. */
function amagaNoms_(text, alumnat, id) {
  const de = {}; const afegeix = (p, a) => { if (p.length > 2 && /^\p{Lu}/u.test(p)) (de[p] = de[p] || new Set()).add(a.id); };
  for (const a of alumnat) for (const t of [a.nom, a.cognoms]) { afegeix(t, a); t.split(/[\s-]+/).forEach((p) => afegeix(p, a)); }
  const peces = Object.keys(de).sort((a, b) => b.length - a.length).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); const net = String(text).replace(/\s+/g, ' ').trim(); if (!peces.length) return net;
  return net.replace(new RegExp(`(?<!\\p{L})(?:([Dd]e|[Aa]) )?(?:([Dd]el|[Aa]l) |(?:[Ee][ln]|[LlNn]a) |[Ll]['’])?(${peces.join('|')})(?!\\p{L})`, 'gu'), (_, prep, junt, p) => {
    const davant = (prep || (junt || '').slice(0, junt && /^d/i.test(junt) ? 2 : 1)).toLowerCase(); return `${davant ? `${davant} ` : ''}${de[p].has(id) ? '{nom}' : 'un altre alumne'}`;
  }).replace(/(\{nom\}|un altre alumne)(?: \1)+/g, '$1');
}

/** Desa a «Criteris» què s'ha treballat, des del quadre. */
function desaTreballat_(clau, text) {
  return ambPany_(() => {
    const [av, id] = String(clau).split('|'); const c = criteris_(); const fila = c.fila(id); if (!fila || !['0', '1', '2'].includes(av)) throw visible_('No trobo la matèria a «Criteris».');
    c.full.getRange(fila, 4 + Number(av)).setValue(segur_(neteja_(text, 4000).trim())); return true;
  });
}

/** Mateixes regles que nomAmbArticle de js/domini.js: «el Pau», «la Irene», «l’Aya». */
function nomAmbArticle_(a) {
  const nom = a.nom.trim().replace(/(\s+\p{L}\.?)+$/u, ''); if (a.article !== 'el' && a.article !== 'la') return nom;
  const t = nom.toLowerCase(); const pla = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!/^h?[aeiou]/.test(pla) || /^(h?[iy][aeou]|h?u[aeio]|y)/.test(pla)) return `${a.article} ${nom}`;
  return a.article === 'la' && /^h?[iu]/.test(t) ? `la ${nom}` : `l’${nom}`;
}

/** Posa el nom on la IA ha escrit {nom}, amb l'article, les contraccions (del, al, pel) i la majúscula que toquin, encara que ella ja hi hagi posat article. */
function posaNom_(text, alumne) {
  const nom = nomAmbArticle_(alumne);
  return text.replace(/(?<!\p{L})(?:(de|a|per)\s+)?(?:(del|al|pel|el|la)\s+|([ld])['’]\s*)?[{[]\s*nom\s*[}\]]/giu, (tros, prep, mot, elisio, lloc) => {
    const p = (prep || { del: 'de', al: 'a', pel: 'per', d: 'de' }[(mot || elisio || '').toLowerCase()] || '').toLowerCase(); let r = nom;
    if (p && nom.startsWith('el ')) r = `${{ de: 'del', a: 'al', per: 'pel' }[p]} ${nom.slice(3)}`;
    else if (p === 'de' && !/^(la |l’)/.test(nom) && /^h?[aeiouàèéíòóú]/i.test(nom) && !/^h?[iu][aeou]/i.test(nom)) r = `d’${nom}`;
    else if (p) r = `${p} ${nom}`;
    return /^\p{Lu}/u.test(tros) || /(^|[.!?…]\s*)$/.test(text.slice(0, lloc)) ? r.charAt(0).toUpperCase() + r.slice(1) : r;
  });
}

/** Parteix la resposta pels codis que comencen línia, tant si ve neta com amb negretes, vinyetes o en una taula: [{ prefix, codi, text }]. */
function parteixResposta_(resposta) {
  const net = String(resposta || '').slice(0, 200000).replace(/\r/g, ''); const marques = [...net.matchAll(/^[\s|*_#>•·`"«–-]*(?:\d+[.)]\s+)?[*_`]*([1-3]a[\p{L}\p{N}]{1,40})-(\d{2,3})(?!\d)[\s|*_`:.–—-]*/gimu)];
  return marques.map((m, i) => {
    let text = net.slice(m.index + m[0].length, i + 1 < marques.length ? marques[i + 1].index : undefined).trim();
    // Després de l'últim alumne, la IA a vegades hi afegeix un comiat.
    if (i === marques.length - 1) text = text.split(/\n\s*\n/)[0];
    return { prefix: m[1].toLowerCase(), codi: `${m[1]}-${m[2]}`.toLowerCase(), text: text.replace(/\*\*|__|`/g, '').replace(/\s*\|\s*$/, '').replace(/\s+/g, ' ').replace(/^["«“](.*)["»”]$/, '$1').trim() };
  }).filter((x) => x.text);
}

/**
 * Llegeix la resposta de la IA i diu on anirà cada observació; amb `desa`, la guarda com a esborrany, que l'app ensenya a Seguiment.
 * Els comentaris que ja estan revisats no es toquen mai.
 */
function reparteixResposta_(clau, resposta, desa) {
  return ambPany_(() => {
    const t = taulesNotes_().find((x) => x.clau === clau); if (!t) throw visible_('No trobo la pestanya. Tanca el quadre i torna-hi.');
    const peces = parteixResposta_(resposta); const prefix = prefixCodi_(t).toLowerCase();
    if (!peces.length) return { avis: 'No hi trobo cap codi d’alumne. Copia la resposta sencera de la IA i torna-la a enganxar.', files: [], falten: [] };
    const seves = new Map(peces.filter((x) => x.prefix === prefix).map((x) => [x.codi, x.text]));
    if (!seves.size) return { avis: `Aquesta resposta és d’una altra pestanya (${peces[0].codi.split('-')[0]}). Obre-la i enganxa-la allà.`, files: [], falten: [] };
    const codis = codis_(t); const hiHa = comentaris_(); const per = Object.fromEntries(llegeix_('Alumnat').map((a) => [a.id, a])); const files = []; const canvis = []; const quan = Date.now();
    t.ids.forEach((id, i) => {
      const cru = seves.get(codis[id].toLowerCase()); if (!cru || !per[id]) return; seves.delete(codis[id].toLowerCase());
      const clauC = `${id}_${t.materia.id}_${t.av + 1}`; const vell = hiHa[clauC]; const text = posaNom_(cru, per[id]).slice(0, 8000);
      const estat = vell && vell.revisat ? 'revisat' : vell && vell.text === text ? 'igual' : vell && vell.text ? 'canvia' : 'nou'; files.push({ nom: t.files[i][0].trim(), text, estat, abans: estat === 'canvia' ? vell.text : '' });
      if (estat === 'nou' || estat === 'canvia') canvis.push({ tipus: 'comentari', id: clauC, quan, doc: { id: clauC, alumne: id, materia: t.materia.id, trimestre: t.av + 1, text, revisat: false, modificat: quan } });
    });
    if (desa) for (let i = 0; i < canvis.length; i += 60) desa_(canvis.slice(i, i + 60));
    const fets = new Set(files.map((x) => x.nom));
    return { files, desats: desa ? canvis.length : 0, pendents: canvis.length, sobren: seves.size, falten: t.files.filter((f, i) => prouDades_(t, i) && !fets.has(f[0].trim())).map((f) => f[0].trim()) };
  });
}
