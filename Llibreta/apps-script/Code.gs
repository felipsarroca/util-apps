// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * LlibretApp: servidor. Va lligat al Google Sheets amb les dades.
 *
 * Dos desplegaments del mateix codi:
 *  - Entrada (doGet): només el propietari, amb el seu compte. Dona un codi d'un sol ús per connectar un dispositiu.
 *  - Dades (doPost): accessible des de l'app, però no contesta res sense la clau d'un dispositiu connectat.
 */
const URL_APP = 'https://felipsarroca.github.io/util-apps/Llibreta/';
const ZONA = 'Europe/Madrid';
const MINUTS_CODI = 10;
const ERRORS_CODI = 20;

const TAULES = {
  Alumnat: ['id', 'cognoms', 'nom', 'curs', 'article'],
  Materies: ['id', 'curt', 'nom', 'calendari', 'color', 'grup'],
  Matricules: ['materia', 'alumne', 'nom'],
  Sessions: ['id', 'data', 'inici', 'fi', 'materia', 'criteris', 'abast', 'absents', 'nota', 'tancada', 'modificat'],
  Observacions: ['sessio', 'data', 'materia', 'alumne', 'nom', 'criteri', 'valor'],
  Orals: ['id', 'data', 'materia', 'tema', 'disseny', 'continguts', 'nota_grup', 'alumne', 'nom', 'preparacio', 'domini', 'nota', 'modificat'],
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

/** Amplada mínima perquè els títols dels resums no es tallin. */
const AMPLE_RESUM = 112;
/** Pestanyes resum: una per avaluació. Les escriu el servidor cada vegada que es desa. */
const RESUMS = ['Resum 1a avaluació', 'Resum 2a avaluació', 'Resum 3a avaluació'];
const ASPECTES = [
  ['ordinador', 'Ordinador', 'si'], ['material', 'Material', 'si'], ['puntualitat', 'Puntualitat', 'si'], ['inici', 'Inici de la feina', 'si'],
  ['avisos', 'Avisos', 'compta'], ['treball', 'Treball', 'escala'], ['actitud', 'Actitud', 'escala'],
  ['disseny', 'Oral: disseny', 'grup'], ['continguts', 'Oral: continguts', 'grup'], ['preparacio', 'Oral: preparació', 'propi'], ['domini', 'Oral: domini', 'propi'],
];
const NOTES_ASPECTE = {
  si: 'Mitjana de les sessions observades, de l’1 al 4: 4 si tot ha anat bé, 1 si hi ha marca.',
  compta: 'Mitjana de les sessions observades, de l’1 al 4: 4 sense avisos i un punt menys per cada avís (mínim 1).',
  escala: 'Mitjana de les sessions observades, de l’1 al 4: fluix 1, bé 3, molt bé 4.',
  grup: 'Mitjana de les exposicions orals (nota de tot el grup): NA 1, AS 2, AN 3, AE 4.',
  propi: 'Mitjana de les exposicions orals (nota de l’alumne): NA 1, AS 2, AN 3, AE 4.',
};
const CAP_RESUM = ['Matèria', 'Cognoms', 'Nom', 'Sessions', 'Absències'].concat(ASPECTES.map((a) => a[1]), ['Orals']);

// ---------- Portes d'entrada ----------

function onOpen() {
  SpreadsheetApp.getUi().createMenu('LlibretApp').addItem('Connecta un dispositiu', 'mostraCodi').addItem('Actualitza els resums', 'actualitzaResums').addToUi();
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
    }
  }
  RESUMS.forEach((nom, i) => { if (!llibre.getSheetByName(nom)) creaResum_(llibre, nom, i); });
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
  const matricules = {}; for (const m of llegeix_('Matricules')) (matricules[m.materia] = matricules[m.materia] || []).push(m.alumne);
  const frases = {}; for (const f of llegeix_('Frases')) (frases[f.clau] = frases[f.clau] || []).push(f.frase);
  const materies = llegeix_('Materies').map(sensefila_);
  return {
    config: { curs: cfg.curs || '', trimestres: [1, 2, 3].map((n) => ({ n, inici: cfg[`av${n}_inici`], fi: cfg[`av${n}_fi`] })) },
    materies, alumnes: llegeix_('Alumnat').map(sensefila_), matricules, frases,
    horari: llegeix_('Horari').map((h) => ({ dia: Number(h.dia), inici: hora_(h.inici), fi: hora_(h.fi), titol: h.titol })),
    calendari: enMemoria_('calendari', fresc, () => calendari_(cfg), avisos),
    steam: materies.some((m) => m.grup) ? enMemoria_('steam', fresc, () => steam_(cfg), avisos) || {} : {},
    sessions: sessions_(), orals: orals_(), comentaris: comentaris_(), avisos,
    full: SpreadsheetApp.getActiveSpreadsheet().getUrl(),
  };
}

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
    const d = tot[o.id] = tot[o.id] || { id: o.id, data: o.data, materia: o.materia, tema: o.tema, disseny: Number(o.disseny) || 0, continguts: Number(o.continguts) || 0, nota: o.nota_grup, modificat: Number(o.modificat) || 0, alumnes: {} };
    d.alumnes[o.alumne] = { preparacio: Number(o.preparacio) || 0, domini: Number(o.domini) || 0, nota: o.nota };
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
    for (const { doc: o } of l) if (o) for (const [a, x] of Object.entries(o.alumnes)) files.push([o.id, o.data, o.materia, neteja_(o.tema, 200), o.disseny || '', o.continguts || '', neteja_(o.nota, 4000), a, noms[a] || '', x.preparacio || '', x.domini || '', neteja_(x.nota, 2000), o.modificat]);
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
  const m = []; for (const [mat, l] of Object.entries(p.matricules)) for (const a of l) m.push([mat, a, noms[a] || '']);
  reescriu_('Matricules', m);
  refesResums_();
  return { ok: true };
}

// ---------- Pestanyes resum ----------

function creaResum_(llibre, nom, i) {
  const f = llibre.insertSheet(nom, i); const n = CAP_RESUM.length; const files = f.getMaxRows();
  const primera = 6; const ultima = primera + ASPECTES.length - 1;
  f.getRange(1, 1, 1, n).setValues([CAP_RESUM]).setNotes([CAP_RESUM.map((_, j) => (j + 1 >= primera && j + 1 <= ultima ? NOTES_ASPECTE[ASPECTES[j + 1 - primera][2]] : ''))])
    .setFontWeight('bold').setBackground('#1b2540').setFontColor('#ffffff').setWrap(true).setVerticalAlignment('middle');
  f.getRange(1, 4, files, n - 3).setHorizontalAlignment('center');
  f.getRange(2, 1, files - 1, 3).setNumberFormat('@');
  f.getRange(2, primera, files - 1, ASPECTES.length).setNumberFormat('0.0');
  f.setFrozenRows(1); f.setFrozenColumns(3); f.setTabColor('#27a36f');
  f.setColumnWidths(1, 1, 120); f.setColumnWidths(2, 1, 170); f.setColumnWidths(3, 1, 110); f.setColumnWidths(4, n - 3, AMPLE_RESUM);
  if (f.getMaxColumns() > n) f.deleteColumns(n + 1, f.getMaxColumns() - n);
  const notes = f.getRange(2, primera, files - 1, ASPECTES.length);
  const color = (regla, fons) => regla(SpreadsheetApp.newConditionalFormatRule()).setBackground(fons).setRanges([notes]).build();
  f.setConditionalFormatRules([
    color((r) => r.whenNumberBetween(0.01, 1.499), '#f8d0c8'), color((r) => r.whenNumberBetween(1.5, 2.499), '#fbe7b8'),
    color((r) => r.whenNumberBetween(2.5, 3.499), '#dcefd9'), color((r) => r.whenNumberBetween(3.5, 4), '#a9dcbd'),
  ]);
  f.getRange(1, 1, files, n).createFilter();
  f.protect().setDescription('L’app refà aquesta pestanya cada vegada que desa').setWarningOnly(true);
}

/** Des del menú del full, després de canviar a mà les equivalències o les dates de la pestanya Config. */
function actualitzaResums() {
  prepara();
  ambPany_(resums_);
  SpreadsheetApp.getActiveSpreadsheet().toast('Els resums estan al dia.', 'LlibretApp');
}

/** Les observacions ja són desades: un problema amb els resums no ha de fer creure a l'app que s'han perdut. */
function refesResums_() { try { resums_(); } catch (e) { console.error(e && e.stack ? e.stack : e); } }

function resums_() {
  const taules = calculaResums_(config_(), llegeix_('Alumnat'), llegeix_('Materies'), llegeix_('Matricules'), Object.values(sessions_()), Object.values(orals_()));
  taules.forEach((files, i) => {
    const f = full_(RESUMS[i]); const n = CAP_RESUM.length; const abans = f.getLastRow() - 1;
    const falten = files.length + 1 - f.getMaxRows(); if (falten > 0) f.insertRowsAfter(f.getMaxRows(), falten + 50);
    if (f.getColumnWidth(6) < AMPLE_RESUM) f.setColumnWidths(4, n - 3, AMPLE_RESUM);
    if (files.length) f.getRange(2, 1, files.length, n).setValues(files);
    if (abans > files.length) f.getRange(files.length + 2, 1, abans - files.length, n).clearContent();
  });
}

/**
 * Tres taules (una per avaluació): primer una fila per alumne amb totes les matèries juntes i després una per alumne i matèria.
 * Mateixes regles que js/domini.js: en una sessió tancada, qui no té marca compta com a bé; en una d'oberta només compten els aspectes marcats.
 */
function calculaResums_(cfg, alumnes, materies, matricules, sessions, orals) {
  const inicial = Object.fromEntries(CONFIG_INICIAL);
  const punts = (k) => { const v = parseFloat(String(cfg[`nota_${k}`] || '').replace(',', '.')); return isNaN(v) ? Number(inicial[`nota_${k}`]) : v; };
  const E = { net: punts('sense_incidencia'), incidencia: punts('incidencia'), resta: punts('resta_avis'), escala: [0, punts('fluix'), punts('be'), punts('molt_be')], oral: [0, punts('NA'), punts('AS'), punts('AN'), punts('AE')] };
  const periodes = [1, 2, 3].map((n) => ({ inici: cfg[`av${n}_inici`], fi: cfg[`av${n}_fi`] }));
  const avaluacio = (data) => {
    const dins = periodes.findIndex((p) => data >= p.inici && data <= p.fi); if (dins >= 0) return dins;
    return Math.max(0, periodes.filter((p) => data >= p.inici).length - 1);
  };
  const llistes = {}; for (const m of matricules) (llistes[m.materia] = llistes[m.materia] || new Set()).add(m.alumne);
  const comptes = {};
  const compte = (av, materia, alumne) => { const k = `${av}|${materia}|${alumne}`; return (comptes[k] = comptes[k] || { sessions: 0, absencies: 0, orals: 0, valors: {} }); };
  const apunta = (av, materia, alumne, f) => { f(compte(av, materia, alumne)); f(compte(av, '*', alumne)); };
  const suma = (c, aspecte, valor) => { (c.valors[aspecte] = c.valors[aspecte] || []).push(valor); };

  for (const s of sessions) {
    const av = avaluacio(s.data); const marcats = new Set([].concat(...Object.values(s.obs).map((o) => Object.keys(o))));
    const valids = ASPECTES.filter(([id, , tipus]) => ['si', 'compta', 'escala'].includes(tipus) && s.criteris.includes(id) && (s.tancada || marcats.has(id)));
    const inscrits = llistes[s.materia] || new Set();
    for (const a of new Set([...inscrits, ...Object.keys(s.obs), ...s.absents])) {
      if (s.absents.includes(a)) { apunta(av, s.materia, a, (c) => { c.absencies += 1; }); continue; }
      if ((s.abast && !s.abast.includes(a)) || !valids.length) continue;
      const obs = s.obs[a] || {};
      apunta(av, s.materia, a, (c) => {
        c.sessions += 1;
        for (const [id, , tipus] of valids) {
          const v = Number(obs[id]) || 0;
          suma(c, id, tipus === 'escala' ? E.escala[v || 2] : tipus === 'compta' ? Math.max(E.incidencia, E.net - v * E.resta) : v ? E.incidencia : E.net);
        }
      });
    }
  }
  for (const o of orals) for (const [a, propi] of Object.entries(o.alumnes)) {
    apunta(avaluacio(o.data), o.materia, a, (c) => {
      c.orals += 1;
      for (const [id, , tipus] of ASPECTES) { const v = tipus === 'grup' ? o[id] : tipus === 'propi' ? propi[id] : 0; if (v) suma(c, id, E.oral[v]); }
    });
  }

  const ordenats = [...alumnes].sort((a, b) => a.cognoms.localeCompare(b.cognoms, 'ca') || a.nom.localeCompare(b.nom, 'ca'));
  const mitjana = (l) => (l ? Math.round(l.reduce((x, y) => x + y, 0) / l.length * 100) / 100 : '');
  const fila = (av, materia, etiqueta, a) => {
    const c = comptes[`${av}|${materia}|${a.id}`] || { sessions: 0, absencies: 0, orals: 0, valors: {} };
    return [segur_(etiqueta), segur_(a.cognoms), segur_(a.nom), c.sessions, c.absencies].concat(ASPECTES.map(([id]) => mitjana(c.valors[id])), [c.orals]);
  };
  return periodes.map((_, av) => ordenats.map((a) => fila(av, '*', 'Totes', a))
    .concat(...materies.map((m) => ordenats.filter((a) => (llistes[m.id] && llistes[m.id].has(a.id)) || comptes[`${av}|${m.id}|${a.id}`]).map((a) => fila(av, m.id, m.curt || m.nom, a)))));
}
