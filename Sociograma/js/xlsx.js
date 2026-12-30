/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Generador mínim de fitxers .xlsx (ZIP sense comprimir + SpreadsheetML), sense biblioteques. */

const cod = new TextEncoder();
const TAULA = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc(b) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = TAULA[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function zip(fitxers) {
  const parts = [];
  const central = [];
  let pos = 0;
  for (const [nom, contingut] of fitxers) {
    const n = cod.encode(nom);
    const d = cod.encode(contingut);
    const cap = new DataView(new ArrayBuffer(30));
    cap.setUint32(0, 0x04034b50, true);
    cap.setUint16(4, 20, true);
    cap.setUint16(6, 0x0800, true);
    cap.setUint16(12, 0x21, true);
    cap.setUint32(14, crc(d), true);
    cap.setUint32(18, d.length, true);
    cap.setUint32(22, d.length, true);
    cap.setUint16(26, n.length, true);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(14, 0x21, true);
    c.setUint32(16, crc(d), true);
    c.setUint32(20, d.length, true);
    c.setUint32(24, d.length, true);
    c.setUint16(28, n.length, true);
    c.setUint32(42, pos, true);
    parts.push(new Uint8Array(cap.buffer), n, d);
    central.push(new Uint8Array(c.buffer), n);
    pos += 30 + n.length + d.length;
  }
  const mida = central.reduce((s, x) => s + x.length, 0);
  const fi = new DataView(new ArrayBuffer(22));
  fi.setUint32(0, 0x06054b50, true);
  fi.setUint16(8, fitxers.length, true);
  fi.setUint16(10, fitxers.length, true);
  fi.setUint32(12, mida, true);
  fi.setUint32(16, pos, true);
  return new Blob([...parts, ...central, new Uint8Array(fi.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

const esc = (t) => String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function lletraCol(n) {
  let t = '';
  for (let k = n + 1; k > 0; k = Math.floor((k - 1) / 26)) t = String.fromCharCode(65 + ((k - 1) % 26)) + t;
  return t;
}

/* Estils de cel·la, en l'ordre de cellXfs. */
export const E = { normal: 0, cap: 1, titol: 2, centre: 3, academic: 4, amistat: 5, tots: 6, rebuig: 7, jo: 8, fort: 9, ajust: 10, girat: 11 };
const fons = ['FFEDE7F8', 'FFBFD0F2', 'FFF8DDB0', 'FFCDBBE8', 'FFF0B9C3', 'FFD9D2E3'];
const ESTILS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="15"/><color rgb="FF2B1B3D"/><name val="Calibri"/></font></fonts><fills count="${fons.length + 2}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fons.map(c => `<fill><patternFill patternType="solid"><fgColor rgb="${c}"/></patternFill></fill>`).join('')}</fills><borders count="2"><border/><border><left style="hair"><color rgb="FFC9BFDA"/></left><right style="hair"><color rgb="FFC9BFDA"/></right><top style="hair"><color rgb="FFC9BFDA"/></top><bottom style="hair"><color rgb="FFC9BFDA"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="12">${[
  [0, 0, 0, ''], [1, 2, 1, '<alignment vertical="center" wrapText="1"/>'], [2, 0, 0, ''], [0, 0, 1, '<alignment horizontal="center"/>'],
  [0, 3, 1, '<alignment horizontal="center"/>'], [0, 4, 1, '<alignment horizontal="center"/>'], [0, 5, 1, '<alignment horizontal="center"/>'], [0, 6, 1, '<alignment horizontal="center"/>'],
  [0, 7, 1, ''], [1, 0, 0, ''], [0, 0, 0, '<alignment vertical="top" wrapText="1"/>'], [1, 2, 1, '<alignment horizontal="center" textRotation="60"/>']
].map(([f, p, b, a]) => `<xf fontId="${f}" fillId="${p}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${a}</xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

/* fulls: [{ nom, files: [[valor | [valor, estil]]], amples: [n], fixa: 'B2' }] */
export function llibre(fulls) {
  const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const nomFull = (t) => esc(t.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
  const full = (f) => {
    const files = f.files.map((fila, r) => `<row r="${r + 1}">${fila.map((c, k) => {
      const [v, e] = Array.isArray(c) ? c : [c, 0];
      const ref = `${lletraCol(k)}${r + 1}`;
      if (v === null || v === undefined || v === '') return e ? `<c r="${ref}" s="${e}"/>` : '';
      if (typeof v === 'number') return `<c r="${ref}" s="${e || 0}"><v>${v}</v></c>`;
      return `<c r="${ref}" s="${e || 0}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    }).join('')}</row>`).join('');
    const vista = f.fixa ? (() => {
      const [, col, fil] = f.fixa.match(/([A-Z]+)(\d+)/);
      const x = [...col].reduce((s, l) => s * 26 + l.charCodeAt(0) - 64, 0) - 1;
      const y = Number(fil) - 1;
      return `<sheetViews><sheetView workbookViewId="0"><pane${x ? ` xSplit="${x}"` : ''}${y ? ` ySplit="${y}"` : ''} topLeftCell="${f.fixa}" activePane="${x && y ? 'bottomRight' : x ? 'topRight' : 'bottomLeft'}" state="frozen"/></sheetView></sheetViews>`;
    })() : '';
    const cols = f.amples ? `<cols>${f.amples.map((a, k) => `<col min="${k + 1}" max="${k + 1}" width="${a}" customWidth="1"/>`).join('')}</cols>` : '';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet ${NS}>${vista}${cols}<sheetData>${files}</sheetData></worksheet>`;
  };
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  return zip([
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${fulls.map((_, k) => `<Override PartName="/xl/worksheets/sheet${k + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook ${NS} xmlns:r="${R}"><sheets>${fulls.map((f, k) => `<sheet name="${nomFull(f.nom)}" sheetId="${k + 1}" r:id="rId${k + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${fulls.map((_, k) => `<Relationship Id="rId${k + 1}" Type="${R}/worksheet" Target="worksheets/sheet${k + 1}.xml"/>`).join('')}<Relationship Id="rId${fulls.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', ESTILS],
    ...fulls.map((f, k) => [`xl/worksheets/sheet${k + 1}.xml`, full(f)])
  ]);
}
