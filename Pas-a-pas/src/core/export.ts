// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Exportació de les guies: PDF DIN A4, Word (.docx), pàgina web autònoma (.html), Markdown (.zip amb les imatges),
 * contingut per enganxar (Google Docs, Classroom, correu...) i fitxer editable de Pas a pas (.pasapas).
 * Tot es genera a l'ordinador, sense biblioteques externes.
 */
import type { Guide, GuideFile, Step } from '../shared/types';
import { stepText } from './describe';
import { docText } from './docText';
import { A4, MM, PdfDoc, hexToRgb, mix, textWidth, tint, wrap, type PdfPage, type Rgb } from './pdf';
import { canvasToBlob, renderStep } from './render';
import { makeZip, type ZipEntry } from './zip';
import { COVER_ART, deepCss, hostsOf, kindIcon } from './guideStyle';
import { icon } from '../shared/icons';

export interface StepImage {
  bytes: Uint8Array;
  w: number;
  h: number;
}

export type Images = Map<string, StepImage>;

/** Prepara les imatges finals (JPEG) de tots els passos. */
export async function prepareImages(guide: Guide, getBlob: (id: string) => Promise<Blob | undefined>, maxWidth = 1500, onProgress?: (done: number, total: number) => void): Promise<Images> {
  const out: Images = new Map();
  const withShot = guide.steps.filter((s) => s.shot);
  let done = 0;
  for (const step of withShot) {
    const blob = await getBlob(step.shot!);
    if (blob) {
      const canvas = await renderStep(step, blob, { mode: guide.imageMode, showMark: guide.showMark, color: guide.color, maxWidth });
      const jpeg = await canvasToBlob(canvas, 'image/jpeg', 0.88);
      out.set(step.id, { bytes: new Uint8Array(await jpeg.arrayBuffer()), w: canvas.width, h: canvas.height });
    }
    onProgress?.(++done, withShot.length);
  }
  return out;
}

export function fileName(guide: Guide, ext: string): string {
  const base = (guide.title || docText(guide.lang).untitled).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return `${base || 'Pas a pas'}.${ext}`;
}

const titleOf = (g: Guide) => g.title.trim() || docText(g.lang).untitled;

function metaLine(g: Guide): string {
  const d = docText(g.lang);
  return [d.count(g.steps.length), d.date(new Date(g.updatedAt || Date.now())), g.author.trim()].filter(Boolean).join(' · ');
}

// ─── PDF ──────────────────────────────────────────────────────────────────────────────────

const INK: Rgb = [0.07, 0.09, 0.16];
const MUTED: Rgb = [0.38, 0.42, 0.5];
const LINE: Rgb = [0.84, 0.87, 0.91];
const FRAME: Rgb = [0.886, 0.91, 0.941];
const BAR: Rgb = [0.945, 0.961, 0.976];
const WARN: Rgb = [0.96, 0.62, 0.04];
const WHITE: Rgb = [1, 1, 1];
const NIGHT: Rgb = [27 / 255, 16 / 255, 52 / 255];

/** Color fosc del degradat (el mateix que `deepCss`). */
const deepOf = (c: Rgb) => mix(c, NIGHT, 0.42);

/** Capçalera de la primera pàgina: franja amb degradat, l'escala amb la bandera, el títol i les dades. Retorna on acaba. */
function pdfCover(page: PdfPage, guide: Guide, brand: Rgb, M: number, CW: number): number {
  const d = docText(guide.lang);
  const PW = page.width;
  const deep = deepOf(brand);
  const titleLines = wrap(titleOf(guide), 25, CW - 140, true);
  const pillsY = 52 + titleLines.length * 29 + 12;
  const H = pillsY + 18 + 28;
  // Degradat d'esquerra a dreta (franges fines)
  const N = 90;
  for (let k = 0; k < N; k++) page.rect((PW / N) * k, 0, PW / N + 0.6, H, { fill: mix(brand, deep, k / (N - 1)) });
  const bgAt = (x: number) => mix(brand, deep, Math.min(1, Math.max(0, x / PW)));
  // Il·lustració: escala de quatre graons, camí de punts i bandera (viewBox 300 × 160)
  const sc = 0.6;
  const ox = PW - 300 * sc + 2;
  const oy = H - 160 * sc + 1;
  const P = (x: number, y: number): [number, number] => [ox + x * sc, oy + y * sc];
  const artBg = bgAt(PW - 90);
  page.poly([P(0, 160), P(0, 132), P(60, 132), P(60, 104), P(120, 104), P(120, 76), P(180, 76), P(180, 48), P(300, 48), P(300, 160)], { fill: mix(artBg, WHITE, 0.1) });
  page.poly([P(8, 132), P(60, 132), P(60, 104), P(120, 104), P(120, 76), P(180, 76), P(180, 48), P(232, 48)], { stroke: mix(artBg, WHITE, 0.32), line: 1.2, dash: [0.1, 4.8] });
  [[30, 120, 0.35], [90, 92, 0.5], [150, 64, 0.65], [210, 36, 0.8]].forEach(([x, y, o]) => {
    const [cx, cy] = P(x, y);
    page.circle(cx, cy, 5.5 * sc, mix(artBg, WHITE, o));
  });
  const [fx1, fy1] = P(262, 48);
  const [, fy2] = P(262, 8);
  page.line(fx1, fy1, fx1, fy2, mix(artBg, WHITE, 0.9), 3 * sc);
  page.poly([P(263.5, 9.5), P(288.5, 18), P(263.5, 26.5)], { fill: mix(artBg, WHITE, 0.9) });
  // Textos
  page.text(M, 42, d.kicker.toUpperCase(), 8.5, { bold: true, color: mix(brand, WHITE, 0.82) });
  let y = 52;
  for (const line of titleLines) {
    y += 25;
    page.text(M, y, line, 25, { bold: true, color: WHITE });
    y += 4;
  }
  let px = M;
  const pills = [d.count(guide.steps.length), d.date(new Date(guide.updatedAt || Date.now())), guide.author.trim()].filter(Boolean);
  for (const t of pills) {
    const w = textWidth(t, 9, true) + 20;
    if (px + w > M + CW - 150) break;
    const bg = bgAt(px + w / 2);
    page.rect(px, pillsY, w, 18, { fill: mix(bg, WHITE, 0.16), stroke: mix(bg, WHITE, 0.3), line: 0.6, radius: 9 });
    page.text(px + 10, pillsY + 12.4, t, 9, { bold: true, color: WHITE });
    px += w + 7;
  }
  return H;
}

/** Bandera blanca dins d'un cercle: el final del camí. */
function pdfFlag(page: PdfPage, cx: number, cy: number, r: number): void {
  page.line(cx - r * 0.3, cy - r * 0.5, cx - r * 0.3, cy + r * 0.52, WHITE, r * 0.14);
  page.poly([[cx - r * 0.24, cy - r * 0.5], [cx + r * 0.5, cy - r * 0.26], [cx - r * 0.24, cy - r * 0.02]], { fill: WHITE, stroke: WHITE, line: r * 0.08 });
}

export function buildPdf(guide: Guide, images: Images): Blob {
  const [PW, PH] = A4;
  const M = 17 * MM;
  const CW = PW - 2 * M;
  const TOP = 17 * MM;
  const BOTTOM = PH - 17 * MM;
  const IND = 42; // on comencen el text i la imatge
  const CX = M + 15; // centre de la columna dels números (el camí)
  const brand = hexToRgb(guide.color);
  const badge = mix(brand, deepOf(brand), 0.22);
  const soft = tint(brand, 0.09);
  const ring = tint(brand, 0.16);
  const pathColor = tint(brand, 0.42);
  const d = docText(guide.lang);
  const hosts = hostsOf(guide);
  const doc = new PdfDoc(titleOf(guide), guide.author, guide.lang);
  const pages: PdfPage[] = [];
  let page = doc.addPage(PW, PH);
  pages.push(page);

  const newPage = () => {
    page = doc.addPage(PW, PH);
    pages.push(page);
    page.rect(0, 0, PW, 4, { fill: brand });
    y = TOP;
  };

  let y = pdfCover(page, guide, brand, M, CW) + 24;
  if (guide.intro.trim()) {
    for (const line of wrap(guide.intro.trim(), 11.5, CW)) {
      y += 16.5;
      page.text(M, y, line, 11.5, { color: [0.2, 0.25, 0.33] });
    }
    y += 14;
  }

  guide.steps.forEach((step, i) => {
    const text = stepText(step, guide.lang);
    const lines = wrap(text || ' ', 12.5, CW - IND, true);
    const textH = Math.max(32, lines.length * 16.5 + 12);
    const warn = step.note?.kind === 'warn';
    const label = `${warn ? d.warn : d.tip}:`;
    const noteLines = step.note?.text.trim() ? wrap(`${label} ${step.note.text.trim()}`, 10, CW - IND - 34) : [];
    const noteH = noteLines.length ? noteLines.length * 13.5 + 14 : 0;
    const img = images.get(step.id);
    const BAR_H = 16;
    const fullW = CW - IND;
    let iw = 0;
    let ih = 0;
    if (img) {
      iw = fullW;
      ih = (iw * img.h) / img.w;
      const maxH = 90 * MM;
      if (ih > maxH) {
        ih = maxH;
        iw = (ih * img.w) / img.h;
      }
    }
    // La cloenda sempre va amb l'últim pas, perquè no quedi sola en un full
    const tail = i === guide.steps.length - 1 ? 58 : 0;
    const fixedH = textH + (noteH ? noteH + 8 : 0) + (img ? BAR_H + 12 : 0) + tail;
    const room = () => BOTTOM - y - fixedH;
    const shrinkTo = (h: number) => {
      ih = h;
      iw = Math.min(fullW, (ih * img!.w) / img!.h);
    };
    if (room() < ih) {
      // Si hi cap encongint una mica la imatge, millor que deixar mig full en blanc
      if (img && room() >= ih * 0.7) shrinkTo(room());
      else if (y > TOP + 1) newPage();
    }
    // Si no hi cap ni en un full en blanc, la imatge s'encongeix
    if (img && room() < ih) shrinkTo(Math.max(60, room()));
    const top = y;
    // Número amb anella
    page.circle(CX, y + 15, 17, ring);
    page.circle(CX, y + 15, 13, badge);
    page.text(CX, y + 19.5, String(i + 1), 12.5, { bold: true, color: WHITE, align: 'center' });
    // Instrucció
    let ty = y + 19.5;
    for (const line of lines) {
      page.text(M + IND, ty, line, 12.5, { bold: true, color: INK });
      ty += 16.5;
    }
    y += textH;
    // Consell o avís
    if (noteLines.length) {
      const accent = warn ? WARN : brand;
      page.rect(M + IND, y, CW - IND, noteH, { fill: warn ? [1, 0.984, 0.922] : soft, stroke: warn ? [0.992, 0.902, 0.541] : tint(brand, 0.2), line: 0.6, radius: 7 });
      page.circle(M + IND + 14, y + 14.5, 6.5, accent);
      page.text(M + IND + 14, y + 17.6, warn ? '!' : 'i', 9, { bold: true, color: WHITE, align: 'center' });
      let ny = y + 7 + 10.5;
      noteLines.forEach((l, k) => {
        const x = M + IND + 28;
        if (k === 0 && l.startsWith(label)) {
          page.text(x, ny, label, 10, { bold: true, color: INK });
          page.text(x + textWidth(label + ' ', 10, true), ny, l.slice(label.length + 1), 10, { color: INK });
        } else page.text(x, ny, l, 10, { color: INK });
        ny += 13.5;
      });
      y += noteH + 8;
    }
    // Imatge dins d'una finestra de navegador
    if (img) {
      const fx = M + IND;
      const fw = iw;
      const fh = BAR_H + ih;
      page.rect(fx, y, fw, fh, { fill: BAR, radius: 7 });
      page.image({ data: img.bytes, pxW: img.w, pxH: img.h }, fx, y + BAR_H, iw, ih, { x: fx, y, w: fw, h: fh, radius: 7 });
      page.line(fx, y + BAR_H, fx + fw, y + BAR_H, FRAME, 0.6);
      ([[0.988, 0.647, 0.647], [0.988, 0.827, 0.302], [0.525, 0.937, 0.675]] as Rgb[]).forEach((c, k) => page.circle(fx + 10 + k * 8, y + BAR_H / 2, 2.6, c));
      const host = hosts.get(step.id);
      if (host) {
        const hw = Math.min(textWidth(host, 6.8, true) + 16, fw * 0.6);
        page.rect(fx + 38, y + 3.5, hw, 9, { fill: WHITE, radius: 4.5 });
        page.text(fx + 46, y + 10.5, host.length > 60 ? host.slice(0, 59) + '…' : host, 6.8, { bold: true, color: MUTED });
      }
      page.rect(fx, y, fw, fh, { stroke: FRAME, line: 0.8, radius: 7 });
      y += fh + 12;
    }
    // Camí de punts fins al pas següent (o fins a la cloenda)
    page.line(CX, top + 36, CX, y + 10, pathColor, 1.4, [0.1, 4.2]);
    y += 14;
  });

  // Cloenda
  if (guide.steps.length) {
    if (y + 50 > BOTTOM) newPage();
    page.circle(CX, y + 22, 18, ring);
    page.circle(CX, y + 22, 14, badge);
    pdfFlag(page, CX, y + 22, 14);
    page.rect(M + IND, y + 2, CW - IND, 40, { fill: soft, radius: 8 });
    page.text(M + IND + 14, y + 19, d.doneTitle, 13, { bold: true, color: INK });
    page.text(M + IND + 14, y + 33.5, d.doneText, 10, { color: [0.28, 0.33, 0.41] });
  }

  // Peu de cada full
  const total = pages.length;
  pages.forEach((p, i) => {
    const fy = PH - 9 * MM;
    p.line(M, fy - 12, M + CW, fy - 12, LINE, 0.6);
    p.circle(M + 3, fy - 3, 3, brand);
    const t = titleOf(guide);
    p.text(M + 11, fy, t.length > 70 ? t.slice(0, 69) + '…' : t, 8.5, { color: MUTED });
    p.text(PW - M, fy, d.pageOf(i + 1, total), 8.5, { color: MUTED, align: 'right' });
  });
  return doc.finish();
}

// ─── Word (.docx) ────────────────────────────────────────────────────────────────────────

const xml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);

function run(text: string, opts: { bold?: boolean; color?: string; size?: number; shade?: string; spacing?: number } = {}): string {
  const rpr = `${opts.bold ? '<w:b/>' : ''}${opts.color ? `<w:color w:val="${opts.color}"/>` : ''}${opts.spacing ? `<w:spacing w:val="${opts.spacing}"/>` : ''}${opts.size ? `<w:sz w:val="${opts.size}"/><w:szCs w:val="${opts.size}"/>` : ''}${opts.shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${opts.shade}"/>` : ''}`;
  return `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ''}<w:t xml:space="preserve">${xml(text)}</w:t></w:r>`;
}

export function buildDocx(guide: Guide, images: Images): Blob {
  const d = docText(guide.lang);
  const color = guide.color.replace('#', '').toUpperCase();
  const EMU_CM = 360000;
  const maxW = 15.6 * EMU_CM;
  const maxH = 9.5 * EMU_CM;
  const media: ZipEntry[] = [];
  const rels: string[] = [
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
  ];
  const body: string[] = [];
  // Capçalera: tres paràgrafs amb el mateix fons i la mateixa vora formen una sola franja de color
  const band = (after: number, sides: string[]) =>
    `<w:pPr><w:keepNext/><w:pBdr>${sides.map((side) => `<w:${side} w:val="single" w:sz="4" w:space="${side === 'top' || side === 'bottom' ? 14 : 12}" w:color="${color}"/>`).join('')}</w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="${color}"/><w:ind w:left="284" w:right="284"/><w:spacing w:before="0" w:after="${after}"/></w:pPr>`;
  body.push(`<w:p>${band(60, ['top', 'left', 'right'])}${run(d.kicker.toUpperCase(), { bold: true, color: 'EDE9FE', size: 17, spacing: 30 })}</w:p>`);
  body.push(`<w:p>${band(100, ['left', 'right'])}${run(titleOf(guide), { bold: true, color: 'FFFFFF', size: 46 })}</w:p>`);
  body.push(`<w:p>${band(0, ['left', 'bottom', 'right'])}${run(metaLine(guide), { color: 'FFFFFF', size: 19 })}</w:p>`);
  body.push(`<w:p><w:pPr><w:spacing w:after="160"/></w:pPr></w:p>`);
  if (guide.intro.trim()) for (const para of guide.intro.trim().split(/\n+/)) body.push(`<w:p><w:pPr><w:spacing w:after="160"/></w:pPr>${run(para, { color: '334155', size: 23 })}</w:p>`);
  let n = 0;
  guide.steps.forEach((step, i) => {
    const text = stepText(step, guide.lang);
    body.push(
      `<w:p><w:pPr><w:pStyle w:val="Heading2"/><w:keepNext/><w:tabs><w:tab w:val="left" w:pos="680"/></w:tabs><w:ind w:left="680" w:hanging="680"/></w:pPr>${run(`\u00a0${i + 1}\u00a0`, { bold: true, color: 'FFFFFF', shade: color })}<w:r><w:tab/></w:r>${run(text, { bold: true })}</w:p>`,
    );
    if (step.note?.text.trim()) {
      const warn = step.note.kind === 'warn';
      body.push(
        `<w:p><w:pPr><w:keepNext/><w:ind w:left="680"/><w:shd w:val="clear" w:color="auto" w:fill="${warn ? 'FEF3C7' : 'F1EDFE'}"/><w:pBdr><w:left w:val="single" w:sz="18" w:space="6" w:color="${warn ? 'D97706' : color}"/></w:pBdr></w:pPr>${run(`${warn ? d.warn : d.tip}: `, { bold: true })}${run(step.note.text.trim())}</w:p>`,
      );
    }
    const img = images.get(step.id);
    if (img) {
      n++;
      const rid = `rId${100 + n}`;
      const file = `pas-${String(i + 1).padStart(2, '0')}.jpeg`;
      media.push({ name: `word/media/${file}`, data: img.bytes });
      rels.push(`<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${file}"/>`);
      let cx = maxW;
      let cy = Math.round((cx * img.h) / img.w);
      if (cy > maxH) {
        cy = maxH;
        cx = Math.round((cy * img.w) / img.h);
      }
      body.push(
        `<w:p><w:pPr><w:ind w:left="680"/><w:spacing w:after="360"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="${xml(d.stepN(i + 1))}" descr="${xml(text)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="${file}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:ln w="9525"><a:solidFill><a:srgbClr val="D6DEE8"/></a:solidFill></a:ln></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`,
      );
    } else body.push('<w:p/>');
  });
  if (guide.steps.length)
    body.push(
      `<w:p><w:pPr><w:keepLines/><w:ind w:left="680"/><w:pBdr>${['top', 'left', 'bottom', 'right'].map((side) => `<w:${side} w:val="single" w:sz="4" w:space="8" w:color="F1EDFE"/>`).join('')}</w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="F1EDFE"/><w:spacing w:before="120"/></w:pPr>${run('\u2713 ', { bold: true, color, size: 28 })}${run(d.doneTitle, { bold: true, size: 26 })}<w:r><w:br/></w:r>${run(d.doneText, { color: '475569' })}</w:p>`,
    );
  const document =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body.join('')}` +
    `<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1020" w:right="1020" w:bottom="1020" w:left="1020" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  rels.push('<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>');
  const footer =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="9866"/></w:tabs></w:pPr>${run(titleOf(guide), { color: '64748B', size: 17 })}<w:r><w:rPr><w:color w:val="64748B"/><w:sz w:val="17"/></w:rPr><w:tab/></w:r><w:r><w:rPr><w:color w:val="64748B"/><w:sz w:val="17"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:color w:val="64748B"/><w:sz w:val="17"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:color w:val="64748B"/><w:sz w:val="17"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:color w:val="64748B"/><w:sz w:val="17"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:color w:val="64748B"/><w:sz w:val="17"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
  const styles =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
    `<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="${xml(guide.lang)}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>` +
    `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>` +
    `<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="80"/></w:pPr><w:rPr><w:b/><w:sz w:val="44"/><w:szCs w:val="44"/><w:color w:val="111827"/></w:rPr></w:style>` +
    `<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="120" w:after="120"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/><w:szCs w:val="24"/><w:color w:val="111827"/></w:rPr></w:style>` +
    `</w:styles>`;
  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/>` +
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;
  const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xml(titleOf(guide))}</dc:title><dc:creator>${xml(guide.author || 'Pas a pas')}</dc:creator><dc:language>${xml(guide.lang)}</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</dcterms:created></cp:coreProperties>`;
  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`;
  return new Blob(
    [
      makeZip([
        { name: '[Content_Types].xml', data: contentTypes },
        { name: '_rels/.rels', data: rootRels },
        { name: 'docProps/core.xml', data: core },
        { name: 'word/document.xml', data: document },
        { name: 'word/styles.xml', data: styles },
        { name: 'word/footer1.xml', data: footer },
        { name: 'word/_rels/document.xml.rels', data: docRels },
        ...media,
      ]),
    ],
    { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  );
}

// ─── HTML, Markdown i contingut per enganxar ─────────────────────────────────────────────

const html = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const dataUrl = (img: StepImage) => `data:image/jpeg;base64,${toBase64(img.bytes)}`;

export function buildHtml(guide: Guide, images: Images): string {
  const d = docText(guide.lang);
  const c = guide.color;
  const hosts = hostsOf(guide);
  const steps = guide.steps
    .map((s, i) => {
      const img = images.get(s.id);
      const text = stepText(s, guide.lang);
      const warn = s.note?.kind === 'warn';
      const note = s.note?.text.trim()
        ? `<p class="note${warn ? ' warn' : ''}">${icon(warn ? 'warn' : 'tip', 16)}<span><strong>${html(warn ? d.warn : d.tip)}:</strong> ${html(s.note.text.trim())}</span></p>`
        : '';
      const host = hosts.get(s.id);
      const shot = img
        ? `<figure class="shot"><div class="bar" aria-hidden="true"><i></i><i></i><i></i>${host ? `<span class="addr">${icon('lock', 11)}<span>${html(host)}</span></span>` : ''}</div><img src="${dataUrl(img)}" width="${img.w}" height="${img.h}" alt="${html(text)}" loading="lazy" /></figure>`
        : '';
      return `<li class="step"><div class="rail"><span class="num">${i + 1}<span class="kind">${icon(kindIcon(s), 13)}</span></span></div><div class="body"><p class="text">${html(text)}</p>${note}${shot}</div></li>`;
    })
    .join('\n');
  const pills = [['steps', d.count(guide.steps.length)], ['calendar', d.date(new Date(guide.updatedAt || Date.now()))], ...(guide.author.trim() ? [['user', guide.author.trim()]] : [])]
    .map(([i, t]) => `<span class="pill">${icon(i, 15)}<span>${html(t)}</span></span>`)
    .join('');
  return `<!doctype html>
<html lang="${html(guide.lang)}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="generator" content="Pas a pas" />
<title>${html(titleOf(guide))}</title>
<style>
:root { --c: ${c}; --deep: ${deepCss(c)}; --soft: color-mix(in srgb, var(--c) 9%, #fff); }
* { box-sizing: border-box; }
body { margin: 0; background: #f3f1f9; color: #111827; font: 16px/1.5 Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
main { max-width: 880px; margin: 34px auto; background: #fff; border-radius: 22px; box-shadow: 0 1px 2px rgba(17,24,39,.05), 0 18px 50px rgba(46,16,101,.1); }
.ico { flex-shrink: 0; display: block; }
header { position: relative; overflow: hidden; border-radius: 22px 22px 0 0; padding: 34px 44px 30px; color: #fff; background: radial-gradient(520px 260px at 92% -30%, rgba(255,255,255,.2), transparent 70%), linear-gradient(135deg, var(--c), var(--deep)); }
.cover-art { position: absolute; right: -6px; bottom: -2px; width: 300px; height: 160px; }
.kicker { position: relative; margin: 0 0 10px; display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 800; letter-spacing: .13em; text-transform: uppercase; color: rgba(255,255,255,.86); }
h1 { position: relative; margin: 0; max-width: calc(100% - 210px); font-size: 36px; line-height: 1.15; letter-spacing: -.02em; }
.meta { position: relative; display: flex; flex-wrap: wrap; gap: 8px; max-width: calc(100% - 230px); margin-top: 16px; }
.pill { display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px 5px 9px; border-radius: 99px; background: rgba(255,255,255,.16); border: 1px solid rgba(255,255,255,.24); font-size: 13px; font-weight: 600; }
.content { padding: 26px 44px 34px; }
.intro { margin: 0 0 10px; font-size: 17px; line-height: 1.6; color: #334155; white-space: pre-line; }
ol { list-style: none; margin: 0; padding: 0; }
.step { display: grid; grid-template-columns: 52px 1fr; gap: 16px; padding: 18px 0 20px; break-inside: avoid; }
.rail { position: relative; display: flex; justify-content: center; }
.rail::before { content: ''; position: absolute; left: calc(50% - 1px); top: 50px; bottom: -40px; border-left: 2px dashed color-mix(in srgb, var(--c) 32%, #fff); }
.num { position: relative; width: 44px; height: 44px; border-radius: 50%; color: #fff; font-weight: 800; font-size: 18px; display: grid; place-items: center; background: linear-gradient(140deg, var(--c), var(--deep)); box-shadow: 0 0 0 5px var(--soft), 0 6px 16px color-mix(in srgb, var(--c) 32%, transparent); }
.kind { position: absolute; right: -8px; bottom: -6px; width: 23px; height: 23px; border-radius: 50%; background: #fff; color: var(--c); display: grid; place-items: center; box-shadow: 0 1px 4px rgba(15,23,42,.2); }
.body { min-width: 0; }
.text { margin: 9px 0 0; font-weight: 700; font-size: 18px; line-height: 1.4; }
.note { display: flex; align-items: flex-start; gap: 10px; margin: 12px 0 0; padding: 10px 14px 10px 10px; border-radius: 12px; background: var(--soft); border: 1px solid color-mix(in srgb, var(--c) 18%, #fff); font-size: 15px; }
.note > .ico { box-sizing: content-box; padding: 5px; border-radius: 50%; background: var(--c); color: #fff; }
.note.warn { background: #fffbeb; border-color: #fde68a; }
.note.warn > .ico { background: #f59e0b; }
.note span { padding-top: 2px; }
.shot { margin: 14px 0 0; border-radius: 14px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 10px 30px rgba(15,23,42,.08); }
.bar { display: flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; background: #f1f5f9; border-bottom: 1px solid #e2e8f0; }
.bar i { width: 10px; height: 10px; border-radius: 50%; background: #fca5a5; }
.bar i:nth-child(2) { background: #fcd34d; } .bar i:nth-child(3) { background: #86efac; }
.addr { display: flex; align-items: center; gap: 6px; max-width: 60%; height: 20px; margin-left: 10px; padding: 0 12px 0 9px; border-radius: 7px; background: #fff; color: #64748b; font-size: 11.5px; font-weight: 600; white-space: nowrap; overflow: hidden; }
.shot img { display: block; width: 100%; height: auto; }
.finish { display: grid; grid-template-columns: 52px 1fr; gap: 16px; align-items: center; padding-top: 18px; }
.badge { justify-self: center; width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(140deg, var(--c), var(--deep)); box-shadow: 0 0 0 5px var(--soft); }
.badge .ico { fill: currentColor; }
.finish div { padding: 13px 18px; border-radius: 14px; background: var(--soft); }
.finish strong { display: block; font-size: 18px; }
.finish span { color: #475569; font-size: 15px; }
footer { display: flex; align-items: center; justify-content: center; gap: 7px; padding: 0 44px 26px; color: #94a3b8; font-size: 13px; }
footer .ico { color: var(--c); }
@media (max-width: 640px) { main { margin: 0; border-radius: 0; } header { border-radius: 0; padding: 24px 18px 22px; } h1 { font-size: 27px; max-width: none; } .meta { max-width: none; } .cover-art { width: 190px; height: 101px; opacity: .55; } .content { padding: 18px 18px 24px; } .step, .finish { grid-template-columns: 40px 1fr; gap: 10px; } .num { width: 34px; height: 34px; font-size: 14px; } .kind { width: 18px; height: 18px; right: -8px; bottom: -6px; } .kind .ico { width: 11px; height: 11px; } .rail::before { top: 40px; } .badge { width: 38px; height: 38px; } }
@media print { body { background: #fff; } main { margin: 0; box-shadow: none; border-radius: 0; max-width: none; } header { border-radius: 14px; -webkit-print-color-adjust: exact; print-color-adjust: exact; } .num, .badge, .kind, .note, .finish div, .bar { -webkit-print-color-adjust: exact; print-color-adjust: exact; } .shot { box-shadow: none; } .shot img { max-height: 120mm; width: auto; max-width: 100%; margin: 0 auto; } }
</style>
</head>
<body>
<main>
<header>
${COVER_ART}
<p class="kicker">${icon('steps', 16)}<span>${html(d.kicker)}</span></p>
<h1>${html(titleOf(guide))}</h1>
<div class="meta">${pills}</div>
</header>
<div class="content">
${guide.intro.trim() ? `<p class="intro">${html(guide.intro.trim())}</p>` : ''}
<ol>
${steps}
</ol>
${guide.steps.length ? `<div class="finish"><span class="badge">${icon('flag', 22)}</span><div><strong>${html(d.doneTitle)}</strong><span>${html(d.doneText)}</span></div></div>` : ''}
</div>
<footer>${icon('steps', 15)}<span>${html(d.madeWith)}</span></footer>
</main>
</body>
</html>
`;
}

const mdEscape = (s: string) => s.replace(/([\\`*_[\]#<>|])/g, '\\$1');

export function buildMarkdownZip(guide: Guide, images: Images): Blob {
  const d = docText(guide.lang);
  const files: ZipEntry[] = [];
  const out: string[] = [`# ${mdEscape(titleOf(guide))}`, '', `*${mdEscape(metaLine(guide))}*`, ''];
  if (guide.intro.trim()) out.push(mdEscape(guide.intro.trim()), '');
  guide.steps.forEach((s, i) => {
    const text = stepText(s, guide.lang);
    out.push(`## ${i + 1}. ${mdEscape(text)}`, '');
    if (s.note?.text.trim()) out.push(`> **${s.note.kind === 'warn' ? d.warn : d.tip}:** ${mdEscape(s.note.text.trim())}`, '');
    const img = images.get(s.id);
    if (img) {
      const name = `imatges/pas-${String(i + 1).padStart(2, '0')}.jpg`;
      files.push({ name, data: img.bytes });
      out.push(`![${mdEscape(d.stepN(i + 1))}](${name})`, '');
    }
  });
  if (guide.steps.length) out.push(`**${mdEscape(d.doneTitle)}** ${mdEscape(d.doneText)}`, '');
  out.push('---', '', `*${d.madeWith}*`, '');
  return makeZip([{ name: fileName(guide, 'md'), data: out.join('\n') }, ...files]);
}

/** Contingut per enganxar a Google Docs, Classroom, un correu o Word (imatges reduïdes perquè l'enganxada sigui àgil). */
export function buildClipboard(guide: Guide, images: Images): { html: string; text: string } {
  const d = docText(guide.lang);
  const c = guide.color;
  const parts: string[] = [`<h2>${html(titleOf(guide))}</h2>`];
  const plain: string[] = [titleOf(guide), ''];
  if (guide.intro.trim()) {
    parts.push(`<p>${html(guide.intro.trim())}</p>`);
    plain.push(guide.intro.trim(), '');
  }
  guide.steps.forEach((s, i) => {
    const text = stepText(s, guide.lang);
    parts.push(`<p><b><span style="color:${c}">${i + 1}.</span> ${html(text)}</b></p>`);
    plain.push(`${i + 1}. ${text}`);
    if (s.note?.text.trim()) {
      parts.push(`<p><i><b>${html(s.note.kind === 'warn' ? d.warn : d.tip)}:</b> ${html(s.note.text.trim())}</i></p>`);
      plain.push(`   ${s.note.kind === 'warn' ? d.warn : d.tip}: ${s.note.text.trim()}`);
    }
    const img = images.get(s.id);
    if (img) {
      const w = Math.min(600, img.w);
      parts.push(`<p><img src="${dataUrl(img)}" width="${w}" height="${Math.round((w * img.h) / img.w)}" alt="${html(text)}" /></p>`);
    }
  });
  if (guide.steps.length) {
    parts.push(`<p><b><span style="color:${c}">\u2713</span> ${html(d.doneTitle)}</b> ${html(d.doneText)}</p>`);
    plain.push('', `${d.doneTitle} ${d.doneText}`);
  }
  return { html: parts.join('\n'), text: plain.join('\n') };
}

// ─── Fitxer editable de Pas a pas ────────────────────────────────────────────────────────

export async function buildGuideFile(guide: Guide, getBlob: (id: string) => Promise<Blob | undefined>): Promise<Blob> {
  const shots: Record<string, string> = {};
  for (const s of guide.steps) {
    if (!s.shot) continue;
    const b = await getBlob(s.shot);
    if (b) shots[s.shot] = `data:${b.type || 'image/png'};base64,${toBase64(new Uint8Array(await b.arrayBuffer()))}`;
  }
  const { thumb: _thumb, ...rest } = guide;
  const file: GuideFile = { format: 'pas-a-pas', version: 1, guide: rest, shots };
  return new Blob([JSON.stringify(file)], { type: 'application/json' });
}

export function parseGuideFile(text: string): GuideFile | null {
  try {
    const f = JSON.parse(text) as GuideFile;
    if (f?.format !== 'pas-a-pas' || !f.guide || !Array.isArray(f.guide.steps)) return null;
    return f;
  } catch {
    return null;
  }
}

export function isStepLike(s: unknown): s is Step {
  return !!s && typeof (s as Step).id === 'string' && typeof (s as Step).kind === 'string';
}
