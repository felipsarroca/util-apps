// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Generador de PDF mínim i sense dependències.
 *  - Una imatge per pàgina (JPEG o sense pèrdua amb FlateDecode).
 *  - Text invisible a sobre (mode 3) perquè el PDF es pugui cercar i seleccionar.
 *  - Enllaços clicables.
 *  - Capçalera i peu en Helvetica (WinAnsiEncoding: cobreix el català, el castellà, l'euskera,
 *    el gallec, el francès, l'italià i el portuguès).
 */

export interface PdfImage {
  kind: 'jpeg' | 'flate';
  data: Uint8Array;
  pxW: number;
  pxH: number;
}

export interface PdfText {
  /** Posició i mida de la caixa de la paraula, en punts des de dalt a l'esquerra. */
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
}

export interface PdfLabel {
  x: number;
  /** Línia base, en punts des de dalt. */
  y: number;
  size: number;
  text: string;
  align?: 'left' | 'right';
  color?: [number, number, number];
}

export interface PdfLink {
  x: number;
  y: number;
  w: number;
  h: number;
  url: string;
}

export interface PdfPage {
  width: number;
  height: number;
  image?: { img: PdfImage; x: number; y: number; w: number; h: number };
  texts?: PdfText[];
  labels?: PdfLabel[];
  links?: PdfLink[];
}

const enc = new TextEncoder();

// Amplades de Helvetica (1/1000 em) per als caràcters ASCII 32–126.
const HELV_W = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584,
  556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278,
  469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260,
  334, 584,
];

/** Codis WinAnsi dels caràcters que no coincideixen amb Latin-1. */
const WIN_EXTRA: Record<number, number> = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a,
  0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f,
};

/** Converteix text a bytes WinAnsi; el que no hi cap esdevé «?». */
export function toWinAnsi(text: string): number[] {
  const out: number[] = [];
  for (const ch of text.normalize('NFC')) {
    const c = ch.codePointAt(0)!;
    if (c === 0x2011 || c === 0x2010) out.push(0x2d);
    else if (c === 0x0140 || c === 0x013f) out.push(c === 0x0140 ? 0x6c : 0x4c, 0xb7); // ŀ → l·
    else if (c === 0x00a0 || c === 0x202f) out.push(0x20);
    else if ((c >= 0x20 && c < 0x7f) || (c >= 0xa0 && c <= 0xff)) out.push(c);
    else if (WIN_EXTRA[c] !== undefined) out.push(WIN_EXTRA[c]);
    else out.push(0x3f);
  }
  return out;
}

function pdfString(bytes: number[]): string {
  let s = '(';
  for (const b of bytes) {
    if (b === 0x28 || b === 0x29 || b === 0x5c) s += '\\' + String.fromCharCode(b);
    else if (b < 0x20 || b > 0x7e) s += '\\' + b.toString(8).padStart(3, '0');
    else s += String.fromCharCode(b);
  }
  return s + ')';
}

/** Cadena de text per a metadades (UTF-16BE amb BOM si cal). */
function infoString(text: string): string {
  if (/^[\x20-\x7e]*$/.test(text)) return pdfString([...text].map((c) => c.charCodeAt(0)));
  let hex = 'FEFF';
  for (let i = 0; i < text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  return `<${hex}>`;
}

export function helveticaWidth(bytes: number[], size: number): number {
  let w = 0;
  for (const b of bytes) w += b >= 32 && b <= 126 ? HELV_W[b - 32] : 556;
  return (w / 1000) * size;
}

const n2 = (v: number) => {
  const r = Math.round(v * 100) / 100;
  return Object.is(r, -0) ? '0' : String(r);
};

function pdfDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `D:${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

export class PdfWriter {
  private chunks: Uint8Array[] = [];
  private offsets: number[] = [];
  private length = 0;
  private pageIds: number[] = [];
  private nextId = 4; // 1 catàleg, 2 pàgines, 3 font
  private title: string;

  constructor(title = '') {
    this.title = title;
    this.push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  }

  private push(part: string | Uint8Array): void {
    const bytes = typeof part === 'string' ? latin1(part) : part;
    this.chunks.push(bytes);
    this.length += bytes.length;
  }

  private obj(id: number, body: string | Uint8Array[], dict?: string): void {
    this.offsets[id] = this.length;
    if (typeof body === 'string') {
      this.push(`${id} 0 obj\n${body}\nendobj\n`);
    } else {
      const len = body.reduce((a, b) => a + b.length, 0);
      this.push(`${id} 0 obj\n<< ${dict ?? ''} /Length ${len} >>\nstream\n`);
      body.forEach((b) => this.push(b));
      this.push('\nendstream\nendobj\n');
    }
  }

  addPage(page: PdfPage): void {
    const pageId = this.nextId++;
    const contentId = this.nextId++;
    let imageId = 0;
    const H = page.height;
    const ops: string[] = [];
    if (page.image) {
      imageId = this.nextId++;
      const { img, x, y, w, h } = page.image;
      const filter = img.kind === 'jpeg' ? '/DCTDecode' : '/FlateDecode';
      this.obj(imageId, [img.data], `/Type /XObject /Subtype /Image /Width ${img.pxW} /Height ${img.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter ${filter}`);
      ops.push(`q ${n2(w)} 0 0 ${n2(h)} ${n2(x)} ${n2(H - y - h)} cm /Im0 Do Q`);
    }
    if (page.texts?.length) {
      ops.push('BT 3 Tr');
      for (const t of page.texts) {
        const bytes = toWinAnsi(t.text + ' ');
        if (!bytes.length) continue;
        const size = Math.max(1, t.h * 0.82);
        const natural = helveticaWidth(bytes.slice(0, -1), size) || size;
        const scale = Math.max(10, Math.min(400, (t.w / natural) * 100));
        const baseline = H - (t.y + t.h * 0.8);
        ops.push(`/F1 ${n2(size)} Tf ${n2(scale)} Tz 1 0 0 1 ${n2(t.x)} ${n2(baseline)} Tm ${pdfString(bytes)} Tj`);
      }
      ops.push('ET');
    }
    if (page.labels?.length) {
      for (const l of page.labels) {
        const bytes = toWinAnsi(l.text);
        const w = helveticaWidth(bytes, l.size);
        const x = l.align === 'right' ? l.x - w : l.x;
        const [r, g, b] = l.color ?? [0.42, 0.45, 0.5];
        ops.push(`BT 0 Tr ${n2(r)} ${n2(g)} ${n2(b)} rg /F1 ${n2(l.size)} Tf 100 Tz 1 0 0 1 ${n2(x)} ${n2(H - l.y)} Tm ${pdfString(bytes)} Tj ET`);
      }
    }
    const content = enc.encode(ops.join('\n'));
    this.obj(contentId, [content]);
    const annots: string[] = [];
    for (const l of page.links ?? []) {
      const id = this.nextId++;
      const url = pdfString([...l.url].map((c) => c.charCodeAt(0) & 0xff));
      this.obj(id, `<< /Type /Annot /Subtype /Link /Rect [${n2(l.x)} ${n2(H - l.y - l.h)} ${n2(l.x + l.w)} ${n2(H - l.y)}] /Border [0 0 0] /A << /S /URI /URI ${url} >> >>`);
      annots.push(`${id} 0 R`);
    }
    const res = `/Resources << /Font << /F1 3 0 R >>${imageId ? ` /XObject << /Im0 ${imageId} 0 R >>` : ''} >>`;
    this.obj(
      pageId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n2(page.width)} ${n2(page.height)}] ${res} /Contents ${contentId} 0 R${annots.length ? ` /Annots [${annots.join(' ')}]` : ''} >>`,
    );
    this.pageIds.push(pageId);
  }

  get pageCount(): number {
    return this.pageIds.length;
  }

  finish(): Blob {
    this.obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    this.obj(2, `<< /Type /Pages /Kids [${this.pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${this.pageIds.length} >>`);
    this.obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const infoId = this.nextId++;
    this.obj(infoId, `<< /Title ${infoString(this.title)} /Creator (Captura) /Producer (Captura) /CreationDate (${pdfDate(new Date())}) >>`);
    const xref = this.length;
    const count = this.nextId;
    let table = `xref\n0 ${count}\n0000000000 65535 f \n`;
    for (let i = 1; i < count; i++) table += `${String(this.offsets[i] ?? 0).padStart(10, '0')} 00000 n \n`;
    this.push(table);
    this.push(`trailer\n<< /Size ${count} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(this.chunks as BlobPart[], { type: 'application/pdf' });
  }
}

function latin1(s: string): Uint8Array {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
}

/** Mides de paper en punts (1 pt = 1/72 polzada). */
export const PAPER_PT: Record<string, [number, number]> = {
  a4: [595.28, 841.89],
  a3: [841.89, 1190.55],
  a5: [419.53, 595.28],
  letter: [612, 792],
};

export const MM = 72 / 25.4;
