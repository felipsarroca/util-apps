// SPDX-License-Identifier: AGPL-3.0-or-later
// Imitació mínima (i estricta) dels serveis d'Apps Script que fa servir Code.gs, per provar-lo sense pujar-lo.
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

class Full {
  constructor(nom, files = 1000, columnes = 26) { this.nom = nom; this.max = files; this.cols = columnes; this.d = []; this.id = Full.seguent = (Full.seguent || 100) + 1; }
  getName() { return this.nom; }
  setName(n) { if (this.llibre.getSheetByName(n)) throw new Error('Nom repetit'); this.nom = n; }
  getSheetId() { return this.id; }
  getIndex() { return this.llibre.fulls.indexOf(this) + 1; }
  hideSheet() { this.amagat = true; }
  setRowHeights() {} showColumns() {} getProtections() { return []; } hideColumns() {} setColumnGroupControlPosition() {}
  getMaxRows() { return this.max; }
  getMaxColumns() { return this.cols; }
  getLastRow() { for (let i = this.d.length; i > 0; i--) if (this.d[i - 1]?.some((x) => x !== '' && x !== undefined)) return i; return 0; }
  setFrozenRows(n) { this.fixes = n; }
  setFrozenColumns() {} setTabColor() {} setConditionalFormatRules(r) { this.regles = r; }
  setColumnWidths(c, n) { if (c + n - 1 > this.cols) throw new Error('Columnes fora del full'); }
  deleteColumns(c, n) { if (c + n - 1 > this.cols) throw new Error('Columnes fora del full'); this.cols -= n; }
  insertColumnsAfter(c, n) { if (c > this.cols) throw new Error('Columnes fora del full'); this.cols += n; }
  protect() { const p = { setDescription: () => p, setWarningOnly: () => p }; return p; }
  insertRowsAfter(_, n) { this.max += n; }
  insertRowAfter() { this.max += 1; }
  deleteRows(f, n) {
    if (n < 1) throw new Error('Cal una fila com a mínim');
    if (f < 1 || f + n - 1 > this.max) throw new Error('Files fora del full');
    if (this.max - n <= (this.fixes || 0)) throw new Error('No es poden esborrar totes les files no fixades');
    this.d.splice(f - 1, n); this.max -= n;
  }
  getDataRange() { return this.getRange(1, 1, Math.max(1, this.getLastRow()), this.cols); }
  getRange(f, c, nf = 1, nc = 1) {
    if (f < 1 || nf < 1 || nc < 1 || f + nf - 1 > this.max || c + nc - 1 > this.cols) throw new Error(`Interval fora del full ${this.nom}: ${f},${c},${nf},${nc}`);
    const full = this;
    const r = {
      setNumberFormat: () => r, setFontWeight: () => r, setBackground: () => r, setFontColor: () => r, setWrap: () => r, setVerticalAlignment: () => r, setHorizontalAlignment: () => r,
      setFontFamily: () => r, setFontSize: () => r, merge: () => r, setBorder: () => r, breakApart: () => r, clearNote: () => r,
      shiftColumnGroupDepth(n) { const g = full.grups ||= {}; for (let i = c; i < c + nc; i++) g[i] = Math.max(0, (g[i] || 0) + n); return r; }, setValue: (v) => r.setValues([[v]]),
      setNotes(v) { if (v.length !== nf || v.some((x) => x.length !== nc)) throw new Error('Mides que no quadren'); return r; },
      createFilter() { if (full.filtre) throw new Error('Ja hi ha un filtre'); full.filtre = true; },
      setValues(v) {
        if (v.length !== nf || v.some((x) => x.length !== nc)) throw new Error('Mides que no quadren');
        v.forEach((fila, i) => {
          const d = full.d[f - 1 + i] ||= [];
          fila.forEach((x, j) => {
            if (typeof x === 'string' && x.startsWith('=')) throw new Error(`Injecció de fórmula: ${x}`);
            if (typeof x === 'string' && x.length > 50000) throw new Error('Cel·la massa llarga');
            d[c - 1 + j] = typeof x === 'string' && x.startsWith("'") ? x.slice(1) : x;
          });
        });
        return r;
      },
      getValues: () => Array.from({ length: nf }, (_, i) => Array.from({ length: nc }, (_, j) => full.d[f - 1 + i]?.[c - 1 + j] ?? '')),
      clearContent() { for (let i = 0; i < nf; i++) for (let j = 0; j < nc; j++) if (full.d[f - 1 + i]) full.d[f - 1 + i][c - 1 + j] = ''; return r; },
    };
    return r;
  }
}

class Llibre {
  constructor(fulls) { this.fulls = fulls; for (const f of fulls) f.llibre = this; }
  getSheets() { return [...this.fulls]; }
  getSheetByName(n) { return this.fulls.find((f) => f.nom === n) || null; }
  insertSheet(n, i = this.fulls.length, { template } = {}) {
    if (this.getSheetByName(n)) throw new Error('Nom repetit');
    const f = new Full(n, template?.max, template?.cols); if (template) f.d = structuredClone(template.d);
    f.llibre = this; this.fulls.splice(i, 0, f); return f;
  }
  toast() {} getActiveSheet() { return this.actiu || this.fulls[0]; } setActiveSheet(f) { this.actiu = f; }
  deleteSheet(f) { this.fulls = this.fulls.filter((x) => x !== f); }
  getUrl() { return 'https://docs.google.com/spreadsheets/d/exemple/edit'; }
  getSpreadsheetTimeZone() { return this.zona || 'America/New_York'; }
  setSpreadsheetTimeZone(z) { this.zona = z; }
  setSpreadsheetLocale() {}
  getOwner() { return { getEmail: () => 'docent@exemple.cat' }; }
}

const fullAmb = (nom, dades) => { const f = new Full(nom); f.d = dades.map((x) => [...x]); return f; };

export function creaGas({ esdeveniments = [], steam = null, local = {} } = {}) {
  const llibre = new Llibre([new Full('Full 1')]);
  const propietats = new Map(); const memoria = new Map();
  const g = { llibre, propietats, memoria, esdeveniments, actiu: 'docent@exemple.cat', efectiu: 'docent@exemple.cat', calendari: true, lecturesCalendari: 0, panyOcupat: false };
  const quan = (d, patro) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
    return { 'yyyy-MM-dd': `${p.year}-${p.month}-${p.day}`, 'HH:mm': `${p.hour}:${p.minute}`, 'd/M/yyyy': `${+p.day}/${+p.month}/${p.year}` }[patro];
  };
  const context = {
    console: { error() {} }, Date, JSON, Math, String, Number, Object, Array, Boolean, Set, Error, LOCAL: local,
    SpreadsheetApp: { GroupControlTogglePosition: {}, ProtectionType: {}, getActiveSpreadsheet: () => llibre, flush() {}, openByUrl: () => { if (!steam) throw new Error('Sense accés'); return new Llibre([fullAmb('Distribució', steam.distribucio), fullAmb('Sessions', steam.sessions)]); }, getActiveSheet: () => g.obert, getUi: () => ({ ButtonSet: {}, alert: (t) => { g.alerta = t; }, showModalDialog: () => { g.quadre = JSON.parse(g.plantilla.dades); } }),
      newConditionalFormatRule: () => { const x = { whenNumberBetween: (a, b) => { x.de = a; x.fins = b; return x; }, setBackground: () => x, setRanges: () => x, build: () => x }; return x; } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => propietats.get(k) ?? null, setProperty: (k, v) => propietats.set(k, String(v)), deleteProperty: (k) => propietats.delete(k), getProperties: () => Object.fromEntries(propietats) }) },
    CacheService: { getScriptCache: () => ({ get: (k) => memoria.get(k) ?? null, put: (k, v) => memoria.set(k, v), remove: (k) => memoria.delete(k) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !g.panyOcupat, releaseLock() {} }) },
    Session: { getActiveUser: () => ({ getEmail: () => g.actiu }), getEffectiveUser: () => ({ getEmail: () => g.efectiu }) },
    CalendarApp: { getCalendarsByName: () => (g.calendari ? [{ getEvents: (a, b) => { g.lecturesCalendari++; return g.esdeveniments.filter((e) => new Date(e.inici) < b && new Date(e.fi) > a).map((e) => ({ isAllDayEvent: () => !!e.totDia, getStartTime: () => new Date(e.inici), getEndTime: () => new Date(e.fi), getTitle: () => e.titol })); } }] : []) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, getUuid: () => randomUUID(), formatDate: (d, _, p) => quan(d, p),
      computeDigest: (_, t) => [...createHash('sha256').update(t, 'utf8').digest()].map((b) => (b > 127 ? b - 256 : b)),
      base64EncodeWebSafe: (b) => Buffer.from(b.map((x) => (x + 256) % 256)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
    },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ text: t, setMimeType() { return this; } }) },
    HtmlService: { createTemplateFromFile: (nom) => { const p = g.plantilla = nom === 'IA' ? { evaluate: () => { const s = { setWidth: () => s, setHeight: () => s }; return s; } } : { evaluate: () => { g.pagina = { codi: p.codi, url: p.url }; const s = { setTitle: () => s, addMetaTag: () => s }; return s; } }; return p; } },
  };
  vm.createContext(context);
  vm.runInContext(readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8'), context);
  g.post = (cos) => JSON.parse(context.doPost({ postData: { contents: typeof cos === 'string' ? cos : JSON.stringify(cos) } }).text);
  g.codi = () => { context.doGet(); return g.pagina.codi.replace('-', ''); };
  g.f = context;
  g.files = (nom) => llibre.getSheetByName(nom).d.slice(1).filter((x) => x.some((y) => y !== ''));
  return g;
}
