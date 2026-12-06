// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Generador de PDF mínim i sense dependències (basat en el de Captura).
 *  - Text real (Helvetica i Helvetica Negreta, WinAnsiEncoding): cobreix el català, el castellà, l'euskera,
 *    el gallec, l'anglès, el francès, l'italià i el portuguès. El text es pot cercar i copiar.
 *  - Imatges JPEG, rectangles (també arrodonits), cercles i enllaços.
 * Les coordenades es donen en punts des de dalt a l'esquerra.
 */

import type { Shape } from './svgpath';

export interface PdfJpeg {
  data: Uint8Array;
  pxW: number;
  pxH: number;
}

export type Rgb = [number, number, number];
export type FontKey = 'R' | 'B';

const enc = new TextEncoder();

// Amplades de Helvetica i Helvetica-Bold (1/1000 em) per als caràcters ASCII 32–126.
const HELV = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584,
  556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278,
  469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260,
  334, 584,
];
const HELV_B = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584,
  611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333,
  584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280,
  389, 584,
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
    else if (c === 0x00a0 || c === 0x202f || c === 0x2009) out.push(0x20);
    else if ((c >= 0x20 && c < 0x7f) || (c >= 0xa0 && c <= 0xff)) out.push(c);
    else if (WIN_EXTRA[c] !== undefined) out.push(WIN_EXTRA[c]);
    else out.push(0x3f);
  }
  return out;
}

function charWidth(ch: string, bold: boolean): number {
  const table = bold ? HELV_B : HELV;
  let c = ch.charCodeAt(0);
  if (c >= 32 && c <= 126) return table[c - 32];
  // Lletres accentuades: amplada de la lletra base
  const base = ch.normalize('NFD').charCodeAt(0);
  if (base >= 32 && base <= 126) return table[base - 32];
  c = ch.codePointAt(0)!;
  if (c === 0x2026) return 1000;
  if (c === 0x2014) return 1000;
  if (c === 0x2013) return 556;
  if (c === 0xab || c === 0xbb) return 556;
  if (c === 0x2018 || c === 0x2019) return bold ? 278 : 222;
  if (c === 0x201c || c === 0x201d) return bold ? 500 : 333;
  if (c === 0xb7) return 278;
  if (c === 0xa0 || c === 0x202f) return 278;
  return 556;
}

export function textWidth(text: string, size: number, bold = false): number {
  let w = 0;
  for (const ch of text.normalize('NFC')) w += charWidth(ch, bold);
  return (w / 1000) * size;
}

/** Parteix el text en línies que caben a l'amplada indicada (respecta els salts de línia escrits). */
export function wrap(text: string, size: number, maxWidth: number, bold = false): string[] {
  const lines: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    const words = para.split(/ +/);
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (textWidth(candidate, size, bold) <= maxWidth || !line) {
        // Paraula sola massa llarga (una adreça web): es talla per caràcters
        if (!line && textWidth(word, size, bold) > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (textWidth(chunk + ch, size, bold) > maxWidth && chunk) {
              lines.push(chunk);
              chunk = '';
            }
            chunk += ch;
          }
          line = chunk;
        } else line = candidate;
      } else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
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

const n2 = (v: number) => {
  const r = Math.round(v * 100) / 100;
  return Object.is(r, -0) ? '0' : String(r);
};
const rgb = ([r, g, b]: Rgb) => `${n2(r)} ${n2(g)} ${n2(b)}`;

function pdfDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `D:${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function latin1(s: string): Uint8Array {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
}

export class PdfPage {
  readonly ops: string[] = [];
  readonly images = new Map<string, number>();
  readonly links: Array<{ x: number; y: number; w: number; h: number; url?: string; dest?: { page: number; y: number } }> = [];

  constructor(
    private readonly doc: PdfDoc,
    readonly width: number,
    readonly height: number,
  ) {}

  /** Text d'una línia. `y` és la línia base, des de dalt. */
  text(x: number, y: number, str: string, size: number, opts: { bold?: boolean; color?: Rgb; align?: 'left' | 'center' | 'right' } = {}): void {
    const bytes = toWinAnsi(str);
    if (!bytes.length) return;
    const w = textWidth(str, size, opts.bold);
    const left = opts.align === 'right' ? x - w : opts.align === 'center' ? x - w / 2 : x;
    this.ops.push(`BT ${rgb(opts.color ?? [0.07, 0.09, 0.16])} rg /${opts.bold ? 'F2' : 'F1'} ${n2(size)} Tf 1 0 0 1 ${n2(left)} ${n2(this.height - y)} Tm ${pdfString(bytes)} Tj ET`);
  }

  /** Camí d'un rectangle (arrodonit o no) en coordenades del PDF. */
  private rectPath(x: number, y: number, w: number, h: number, radius = 0): string {
    const Y = this.height - y - h;
    const r = Math.min(radius, w / 2, h / 2);
    if (r <= 0) return `${n2(x)} ${n2(Y)} ${n2(w)} ${n2(h)} re`;
    const k = r * 0.5523;
    const x1 = x, y1 = Y, x2 = x + w, y2 = Y + h;
    return (
      `${n2(x1 + r)} ${n2(y1)} m ${n2(x2 - r)} ${n2(y1)} l ${n2(x2 - r + k)} ${n2(y1)} ${n2(x2)} ${n2(y1 + r - k)} ${n2(x2)} ${n2(y1 + r)} c ` +
      `${n2(x2)} ${n2(y2 - r)} l ${n2(x2)} ${n2(y2 - r + k)} ${n2(x2 - r + k)} ${n2(y2)} ${n2(x2 - r)} ${n2(y2)} c ` +
      `${n2(x1 + r)} ${n2(y2)} l ${n2(x1 + r - k)} ${n2(y2)} ${n2(x1)} ${n2(y2 - r + k)} ${n2(x1)} ${n2(y2 - r)} c ` +
      `${n2(x1)} ${n2(y1 + r)} l ${n2(x1)} ${n2(y1 + r - k)} ${n2(x1 + r - k)} ${n2(y1)} ${n2(x1 + r)} ${n2(y1)} c h`
    );
  }

  rect(x: number, y: number, w: number, h: number, opts: { fill?: Rgb; stroke?: Rgb; line?: number; radius?: number }): void {
    const path = this.rectPath(x, y, w, h, opts.radius ?? 0);
    const paint = opts.fill && opts.stroke ? 'B' : opts.fill ? 'f' : 'S';
    this.ops.push(`q ${opts.fill ? `${rgb(opts.fill)} rg ` : ''}${opts.stroke ? `${rgb(opts.stroke)} RG ${n2(opts.line ?? 0.75)} w ` : ''}${path} ${paint} Q`);
  }

  /** Línia recta, contínua o discontínua, amb els extrems arrodonits. */
  line(x1: number, y1: number, x2: number, y2: number, color: Rgb, width = 1, dash?: [number, number]): void {
    this.ops.push(`q ${rgb(color)} RG ${n2(width)} w 1 J 1 j ${dash ? `[${n2(dash[0])} ${n2(dash[1])}] 0 d ` : ''}${n2(x1)} ${n2(this.height - y1)} m ${n2(x2)} ${n2(this.height - y2)} l S Q`);
  }

  /** Polígon (ple) o línia trencada (traç), amb unions arrodonides. */
  poly(points: Array<[number, number]>, opts: { fill?: Rgb; stroke?: Rgb; line?: number; close?: boolean; dash?: [number, number] }): void {
    if (points.length < 2) return;
    const path = points.map(([x, y], i) => `${n2(x)} ${n2(this.height - y)} ${i ? 'l' : 'm'}`).join(' ') + (opts.close || opts.fill ? ' h' : '');
    const paint = opts.fill && opts.stroke ? 'B' : opts.fill ? 'f' : 'S';
    this.ops.push(`q 1 J 1 j ${opts.dash ? `[${n2(opts.dash[0])} ${n2(opts.dash[1])}] 0 d ` : ''}${opts.fill ? `${rgb(opts.fill)} rg ` : ''}${opts.stroke ? `${rgb(opts.stroke)} RG ${n2(opts.line ?? 1)} w ` : ''}${path} ${paint} Q`);
  }

  circle(cx: number, cy: number, r: number, fill: Rgb): void {
    const k = r * 0.5523;
    const X = cx;
    const Y = this.height - cy;
    this.ops.push(
      `q ${rgb(fill)} rg ${n2(X + r)} ${n2(Y)} m ${n2(X + r)} ${n2(Y + k)} ${n2(X + k)} ${n2(Y + r)} ${n2(X)} ${n2(Y + r)} c ` +
        `${n2(X - k)} ${n2(Y + r)} ${n2(X - r)} ${n2(Y + k)} ${n2(X - r)} ${n2(Y)} c ${n2(X - r)} ${n2(Y - k)} ${n2(X - k)} ${n2(Y - r)} ${n2(X)} ${n2(Y - r)} c ` +
        `${n2(X + k)} ${n2(Y - r)} ${n2(X + r)} ${n2(Y - k)} ${n2(X + r)} ${n2(Y)} c f Q`,
    );
  }

  /** Imatge JPEG; amb `clip`, retallada dins d'un rectangle arrodonit (coordenades des de dalt). */
  image(img: PdfJpeg, x: number, y: number, w: number, h: number, clip?: { x: number; y: number; w: number; h: number; radius: number }): void {
    const id = this.doc.addImage(img);
    const name = `Im${this.images.size}`;
    this.images.set(name, id);
    const c = clip ? `${this.rectPath(clip.x, clip.y, clip.w, clip.h, clip.radius)} W n ` : '';
    this.ops.push(`q ${c}${n2(w)} 0 0 ${n2(h)} ${n2(x)} ${n2(this.height - y - h)} cm /${name} Do Q`);
  }

  link(x: number, y: number, w: number, h: number, url: string): void {
    this.links.push({ x, y, w, h, url });
  }

  /** Enllaç intern: porta a la pàgina `page` (començant per 0), a l'altura `y`. */
  linkTo(x: number, y: number, w: number, h: number, page: number, toY: number): void {
    this.links.push({ x, y, w, h, dest: { page, y: toY } });
  }

  /** Formes convertides d'SVG (coordenades des de dalt), pintades d'un sol color. */
  shapes(list: Shape[], color: Rgb, lineWidth = 1): void {
    if (!list.length) return;
    const body = list.map((s) => `${s.d} ${s.fill && s.stroke ? 'B' : s.fill ? 'f' : 'S'}`).join(' ');
    this.ops.push(`q 1 0 0 -1 0 ${n2(this.height)} cm ${rgb(color)} rg ${rgb(color)} RG ${n2(lineWidth)} w 1 J 1 j ${body} Q`);
  }
}

export class PdfDoc {
  private chunks: Uint8Array[] = [];
  private offsets: number[] = [];
  private length = 0;
  private pages: PdfPage[] = [];
  private outline: Array<{ title: string; page: number; y: number; level: 0 | 1 }> = [];
  private nextId = 5; // 1 catàleg, 2 pàgines, 3 i 4 fonts

  constructor(
    private readonly title = '',
    private readonly author = '',
    private readonly lang = 'ca',
  ) {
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

  addImage(img: PdfJpeg): number {
    const id = this.nextId++;
    this.obj(id, [img.data], `/Type /XObject /Subtype /Image /Width ${img.pxW} /Height ${img.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`);
    return id;
  }

  addPage(width: number, height: number): PdfPage {
    const p = new PdfPage(this, width, height);
    this.pages.push(p);
    return p;
  }

  get pageCount(): number {
    return this.pages.length;
  }

  /** Entrada de l'índex lateral del lector de PDF (marcadors). El nivell 1 penja de l'últim de nivell 0. */
  bookmark(title: string, page: number, y: number, level: 0 | 1 = 0): void {
    this.outline.push({ title, page, y, level });
  }

  private dest(pageIds: number[], page: number, y: number): string {
    const p = this.pages[page];
    return `[${pageIds[page]} 0 R /XYZ 0 ${n2(p ? p.height - Math.max(0, y) : 0)} null]`;
  }

  finish(): Blob {
    // Els identificadors de les pàgines es reserven abans, perquè els enllaços interns hi puguin apuntar
    const pageIds = this.pages.map(() => this.nextId++);
    this.pages.forEach((page, pi) => {
      const contentId = this.nextId++;
      this.obj(contentId, [enc.encode(page.ops.join('\n'))]);
      const annots: string[] = [];
      for (const l of page.links) {
        const id = this.nextId++;
        const rect = `/Rect [${n2(l.x)} ${n2(page.height - l.y - l.h)} ${n2(l.x + l.w)} ${n2(page.height - l.y)}] /Border [0 0 0]`;
        if (l.dest) this.obj(id, `<< /Type /Annot /Subtype /Link ${rect} /Dest ${this.dest(pageIds, l.dest.page, l.dest.y)} >>`);
        else this.obj(id, `<< /Type /Annot /Subtype /Link ${rect} /A << /S /URI /URI ${pdfString([...(l.url ?? '')].map((c) => c.charCodeAt(0) & 0xff))} >> >>`);
        annots.push(`${id} 0 R`);
      }
      const xobj = page.images.size ? ` /XObject << ${[...page.images].map(([n, id]) => `/${n} ${id} 0 R`).join(' ')} >>` : '';
      const pageId = pageIds[pi];
      this.obj(
        pageId,
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n2(page.width)} ${n2(page.height)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xobj} >> /Contents ${contentId} 0 R${annots.length ? ` /Annots [${annots.join(' ')}]` : ''} >>`,
      );
    });
    const outlineId = this.writeOutline(pageIds);
    this.obj(1, `<< /Type /Catalog /Pages 2 0 R /Lang ${infoString(this.lang)}${outlineId ? ` /Outlines ${outlineId} 0 R /PageMode /UseOutlines` : ''} >>`);
    this.obj(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`);
    this.obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    this.obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const infoId = this.nextId++;
    this.obj(infoId, `<< /Title ${infoString(this.title)}${this.author ? ` /Author ${infoString(this.author)}` : ''} /Creator (Pas a pas) /Producer (Pas a pas) /CreationDate (${pdfDate(new Date())}) >>`);
    const xref = this.length;
    const count = this.nextId;
    let table = `xref\n0 ${count}\n0000000000 65535 f \n`;
    for (let i = 1; i < count; i++) table += `${String(this.offsets[i] ?? 0).padStart(10, '0')} 00000 n \n`;
    this.push(table);
    this.push(`trailer\n<< /Size ${count} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(this.chunks as BlobPart[], { type: 'application/pdf' });
  }

  /** Marcadors en dos nivells (apartats i passos). Retorna l'identificador de l'arrel o 0. */
  private writeOutline(pageIds: number[]): number {
    if (!this.outline.length) return 0;
    type Item = { id: number; title: string; page: number; y: number; kids: Item[] };
    const tops: Item[] = [];
    for (const o of this.outline) {
      const item: Item = { id: this.nextId++, title: o.title, page: o.page, y: o.y, kids: [] };
      if (o.level === 1 && tops.length) tops[tops.length - 1].kids.push(item);
      else tops.push(item);
    }
    const rootId = this.nextId++;
    const write = (list: Item[], parent: number) =>
      list.forEach((it, i) => {
        const links = `${i > 0 ? ` /Prev ${list[i - 1].id} 0 R` : ''}${i < list.length - 1 ? ` /Next ${list[i + 1].id} 0 R` : ''}`;
        const kids = it.kids.length ? ` /First ${it.kids[0].id} 0 R /Last ${it.kids[it.kids.length - 1].id} 0 R /Count ${it.kids.length}` : '';
        this.obj(it.id, `<< /Title ${infoString(it.title)} /Parent ${parent} 0 R${links}${kids} /Dest ${this.dest(pageIds, it.page, it.y)} >>`);
        write(it.kids, it.id);
      });
    write(tops, rootId);
    const count = tops.reduce((a, t) => a + 1 + t.kids.length, 0);
    this.obj(rootId, `<< /Type /Outlines /First ${tops[0].id} 0 R /Last ${tops[tops.length - 1].id} 0 R /Count ${count} >>`);
    return rootId;
  }
}

export const A4: [number, number] = [595.28, 841.89];
export const MM = 72 / 25.4;

export function hexToRgb(hex: string): Rgb {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return [0.49, 0.23, 0.93];
  return [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255];
}

/** Barreja un color amb el blanc (t = 0 → blanc, 1 → color). */
/** Barreja de dos colors (t = 0 → a, t = 1 → b). */
export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function tint(c: Rgb, t: number): Rgb {
  return [1 - (1 - c[0]) * t, 1 - (1 - c[1]) * t, 1 - (1 - c[2]) * t];
}
