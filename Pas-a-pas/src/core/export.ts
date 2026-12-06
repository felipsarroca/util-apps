// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Exportació de les guies: PDF DIN A4, Word (.docx), pàgina web autònoma (.html), Markdown (.zip amb les imatges),
 * contingut per enganxar (Google Docs, Classroom, correu...) i fitxer editable de Pas a pas (.pasapas).
 * Tot es genera a l'ordinador, sense biblioteques externes.
 */
import type { Guide, GuideFile, Step } from '../shared/types';
import { moreOf, stepText } from './describe';
import { docText } from './docText';
import { A4, MM, PdfDoc, hexToRgb, mix, textWidth, tint, wrap, type PdfPage, type Rgb } from './pdf';
import { canvasToBlob, renderStep } from './render';
import { makeZip, type ZipEntry } from './zip';
import { FOOT_BOLD, FOOT_MARK_T, HOME_LINK, HOME_SHORT, footMark, KIDS_FEET, KIDS_STAR, coverArt, deepCss, FEET_MASK, hostsOf, isSection, kidsColor, kindIcon, markPoint, numbering, starPath, stepCount, styleOf, tocOf } from './guideStyle';
import { IDENTITY, compose, rotate, scale, svgShapes, translate } from './svgpath';
import { icon, iconPaths } from '../shared/icons';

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
  return [d.count(stepCount(g)), d.date(new Date(g.updatedAt || Date.now())), g.author.trim()].filter(Boolean).join(' · ');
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
const STAR: Rgb = [0.992, 0.902, 0.541];

/** Color fosc del degradat (el mateix que `deepCss`). */
const deepOf = (c: Rgb) => mix(c, NIGHT, 0.42);

/** Icona de línia (de `shared/icons`) centrada a (cx, cy), de `size` punts. */
function pdfIcon(page: PdfPage, name: string, cx: number, cy: number, size: number, color: Rgb): void {
  const k = size / 24;
  page.shapes(svgShapes(iconPaths(name), compose(translate(cx - size / 2, cy - size / 2), scale(k)), { fill: false, stroke: true }), color, 2 * k);
}

/** Petjada (la de la icona) a la pàgina. */
function pdfFoot(page: PdfPage, x: number, y: number, rot: number, sc: number, left: boolean, color: Rgb): void {
  const m = compose(translate(x, y), compose(rotate(rot), scale(left ? -sc : sc, sc)));
  page.shapes(svgShapes(FOOT_BOLD, m, { fill: true, stroke: false }), color);
}

/** Retalla una línia perquè hi càpiga, amb punts suspensius. */
function fit(text: string, size: number, maxW: number, bold = false): string {
  if (textWidth(text, size, bold) <= maxW) return text;
  let t = text;
  while (t && textWidth(t + '…', size, bold) > maxW) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}

/** Petjada de Pas a pas (la de la icona), de `size` punts d'alt, amb el quadre a (x, y). */
function pdfFootMark(page: PdfPage, x: number, y: number, size: number, color: Rgb): void {
  const k = size / 128;
  const T = FOOT_MARK_T;
  const m = compose(translate(x, y), compose(scale(k), compose(translate(T.x, T.y), compose(scale(T.sc), compose(rotate(T.rot), scale(T.widen, 1))))));
  page.shapes(svgShapes(FOOT_BOLD, m, { fill: true, stroke: false }), color);
}

/**
 * Capçalera de la primera pàgina (moderna i infantil): clara i fina, amb un filet del color de la guia,
 * la petjada, el títol, les dades i la il·lustració en traç fi. Gasta poca tinta. Retorna on acaba.
 */
function pdfCover(page: PdfPage, guide: Guide, brand: Rgb, M: number, CW: number, kids: boolean): number {
  const d = docText(guide.lang);
  const PW = page.width;
  const TS = kids ? 25 : 23;
  const titleLines = wrap(titleOf(guide), TS, CW - 150, true);
  const top = 30;
  const pillsY = top + 26 + titleLines.length * (TS + 4) + 8;
  const H = pillsY + 17 + 18;
  // Fons molt suau que s'esvaeix cap avall, filet de color a dalt i línia fina a baix
  const N = 24;
  for (let k = 0; k < N; k++) page.rect(0, (H / N) * k, PW, H / N + 0.6, { fill: tint(brand, 0.055 * (1 - k / N)) });
  page.rect(0, 0, PW, 4, { fill: brand });
  page.line(0, H, PW, H, tint(brand, 0.16), 0.7);
  // Il·lustració (viewBox 300 × 160), del color de la guia
  const sc = 0.5;
  const ox = PW - 300 * sc + 1;
  const oy = H - 160 * sc;
  const P = (x: number, y: number): [number, number] => [ox + x * sc, oy + y * sc];
  if (kids) {
    KIDS_FEET.forEach((f, i) => {
      const [fx, fy] = P(f.x, f.y);
      pdfFoot(page, fx, fy, f.rot, f.sc * sc, f.left, tint(hexToRgb(kidsColor(guide.color, i + 1)), 0.35 + f.o * 0.5));
    });
    page.shapes(svgShapes(`<path d="${starPath(KIDS_STAR.x, KIDS_STAR.y, KIDS_STAR.r)}"/>`, compose(translate(ox, oy), scale(sc)), { fill: true, stroke: false }), [0.961, 0.62, 0.043]);
    ([[228, 16, 3, '#ec4899'], [292, 66, 2.5, '#10b981'], [286, 14, 2, '#3b82f6'], [222, 60, 2, guide.color]] as Array<[number, number, number, string]>).forEach(([x, y, r, c]) => {
      const [cx, cy] = P(x, y);
      page.circle(cx, cy, r * sc, tint(hexToRgb(c), 0.55));
    });
  } else {
    page.poly([P(0, 160), P(0, 132), P(60, 132), P(60, 104), P(120, 104), P(120, 76), P(180, 76), P(180, 48), P(300, 48), P(300, 160)], { fill: tint(brand, 0.07) });
    page.poly([P(8, 132), P(60, 132), P(60, 104), P(120, 104), P(120, 76), P(180, 76), P(180, 48), P(232, 48)], { stroke: tint(brand, 0.45), line: 1, dash: [0.1, 4] });
    [[30, 120, 0.22], [90, 92, 0.38], [150, 64, 0.55], [210, 36, 0.72]].forEach(([x, y, o]) => {
      const [cx, cy] = P(x, y);
      page.circle(cx, cy, 5.5 * sc, tint(brand, o));
    });
    const [fx1, fy1] = P(262, 48);
    const [, fy2] = P(262, 8);
    page.line(fx1, fy1, fx1, fy2, tint(brand, 0.85), 3 * sc);
    page.poly([P(263.5, 9.5), P(288.5, 18), P(263.5, 26.5)], { fill: tint(brand, 0.85) });
  }
  // Textos
  pdfFootMark(page, M - 2, top - 1, 14, brand);
  page.text(M + 13, top + 9, d.kicker.toUpperCase(), 8.5, { bold: true, color: brand });
  let y = top + 14;
  const titleColor = mix(brand, INK, 0.6);
  for (const line of titleLines) {
    y += TS;
    page.text(M, y, line, TS, { bold: true, color: titleColor });
    y += 4;
  }
  let px = M;
  const pills = [d.count(stepCount(guide)), d.date(new Date(guide.updatedAt || Date.now())), guide.author.trim()].filter(Boolean);
  for (const t of pills) {
    const w = textWidth(t, 8.5, true) + 18;
    if (px + w > M + CW - 160) break;
    page.rect(px, pillsY, w, 17, { fill: WHITE, stroke: tint(brand, 0.22), line: 0.6, radius: 8.5 });
    page.text(px + 9, pillsY + 11.6, t, 8.5, { bold: true, color: mix(brand, [0.2, 0.25, 0.33], 0.5) });
    px += w + 6;
  }
  return H;
}

/** Capçalera sòbria: sense fons de color, per estalviar tinta. */
function pdfCoverSober(page: PdfPage, guide: Guide, brand: Rgb, M: number, CW: number, top: number): number {
  const d = docText(guide.lang);
  let y = top + 4;
  pdfFootMark(page, M - 2, y - 10, 14, brand);
  page.text(M + 13, y, d.kicker.toUpperCase(), 8.5, { bold: true, color: brand });
  y += 6;
  for (const line of wrap(titleOf(guide), 22, CW, true)) {
    y += 24;
    page.text(M, y, line, 22, { bold: true, color: INK });
  }
  y += 18;
  page.text(M, y, metaLine(guide), 9.5, { color: MUTED });
  y += 12;
  page.line(M, y, M + CW, y, brand, 1.6);
  return y + 4;
}

/** Bandera blanca dins d'un cercle: el final del camí. */
function pdfFlag(page: PdfPage, cx: number, cy: number, r: number, color: Rgb = WHITE): void {
  page.line(cx - r * 0.3, cy - r * 0.5, cx - r * 0.3, cy + r * 0.52, color, r * 0.14);
  page.poly([[cx - r * 0.24, cy - r * 0.5], [cx + r * 0.5, cy - r * 0.26], [cx - r * 0.24, cy - r * 0.02]], { fill: color, stroke: color, line: r * 0.08 });
}

export function buildPdf(guide: Guide, images: Images): Blob {
  const [PW, PH] = A4;
  const st = styleOf(guide);
  const kids = st === 'kids';
  const sober = st === 'sober';
  const M = 17 * MM;
  const CW = PW - 2 * M;
  const TOP = 17 * MM;
  const BOTTOM = PH - 17 * MM;
  const IND = kids ? 46 : 42; // on comencen el text i la imatge
  const CX = M + (kids ? 17 : 15); // centre de la columna dels números (el camí)
  const two = guide.columns === 2; // dues columnes: pas 1 | pas 2, a sota pas 3 | pas 4...
  const GAP = 18;
  const COLW = (CW - GAP) / 2;
  const TS = kids ? 14 : sober ? 12 : 12.5; // mida de la instrucció
  const STS = two ? TS - 1.5 : TS; // mida de la instrucció als passos (més petita en dues columnes)
  const STL = STS * 1.32;
  const MS = STS - 1.5; // instruccions de més dins d'un pas
  const MSL = MS * 1.32;
  const paired = new Set<string>();
  const brand = hexToRgb(guide.color);
  const soft = tint(brand, kids ? 0.12 : 0.09);
  const d = docText(guide.lang);
  const hosts = hostsOf(guide);
  const nums = numbering(guide);
  const doc = new PdfDoc(titleOf(guide), guide.author, guide.lang);
  const pages: PdfPage[] = [];
  const pos = new Map<string, { page: number; y: number }>();
  let page = doc.addPage(PW, PH);
  pages.push(page);

  const newPage = () => {
    page = doc.addPage(PW, PH);
    pages.push(page);
    if (!sober) page.rect(0, 0, PW, kids ? 6 : 4, { fill: brand });
    y = TOP;
  };

  let y = sober ? pdfCoverSober(page, guide, brand, M, CW, TOP) + 20 : pdfCover(page, guide, brand, M, CW, kids) + 24;
  if (guide.intro.trim()) {
    for (const line of wrap(guide.intro.trim(), 11.5, CW)) {
      y += 16.5;
      page.text(M, y, line, 11.5, { color: [0.2, 0.25, 0.33] });
    }
    y += 14;
  }

  // Índex: se'n reserva el lloc ara i s'hi escriu al final, quan ja se sap a quina pàgina va cada pas
  const toc = tocOf(guide, (s) => stepText(s, guide.lang));
  const tocCols = toc.length > 10 && !toc[0].section ? 2 : 1;
  const ROW = 15;
  const tocY = y;
  const tocH = toc.length ? 36 + Math.ceil(toc.length / tocCols) * ROW + 8 : 0;
  if (tocH && tocY + tocH < BOTTOM - 120) y += tocH + 18;

  let inSection = false;

  /** Mides d'un pas dins d'una amplada (tota la pàgina o una columna); la imatge es pot encongir després. */
  const measure = (step: Step, W: number) => {
    const n = nums.get(step.id)!;
    const text = stepText(step, guide.lang);
    const sc = kids ? hexToRgb(kidsColor(guide.color, n)) : brand;
    const lines = wrap(text || ' ', STS, W - IND, true);
    // Instruccions de més: en lletra normal, amb una fletxa petita
    const extra = moreOf(step).map((l) => wrap(l, MS, W - IND - 12));
    const extraH = extra.reduce((a, ls) => a + ls.length * MSL + 3, 0);
    const textH = Math.max(kids ? 36 : 32, lines.length * STL + 12 + extraH);
    const warn = step.note?.kind === 'warn';
    const label = `${warn ? d.warn : d.tip}:`;
    const noteLines = step.note?.text.trim() ? wrap(`${label} ${step.note.text.trim()}`, 10, W - IND - 34) : [];
    const noteH = noteLines.length ? noteLines.length * 13.5 + 14 : 0;
    const img = images.get(step.id);
    const BAR_H = st === 'modern' ? (two ? 13 : 16) : 0;
    const fullW = W - IND;
    let iw = 0;
    let ih = 0;
    if (img) {
      iw = fullW;
      ih = (iw * img.h) / img.w;
      const maxH = (two ? 70 : 90) * MM;
      if (ih > maxH) {
        ih = maxH;
        iw = (ih * img.w) / img.h;
      }
    }
    const fixedH = textH + (noteH ? noteH + 8 : 0) + (img ? BAR_H + 12 : 0);
    return {
      step, n, text, sc, lines, extra, textH, warn, label, noteLines, noteH, img, BAR_H, W, fixedH,
      get iw() { return iw; },
      get ih() { return ih; },
      shrinkTo(h: number) {
        ih = h;
        iw = Math.min(fullW, (ih * img!.w) / img!.h);
      },
    };
  };
  type Cell = ReturnType<typeof measure>;

  /** Fa cabre una fila de passos al full: si cal, encongeix una mica les imatges (millor que deixar mig full en blanc) o passa al full següent. */
  const fitRow = (cells: Cell[], tail: number) => {
    const need = (c: Cell) => c.fixedH + c.ih;
    let room = BOTTOM - y - tail;
    if (!cells.every((c) => need(c) <= room)) {
      const minK = shrinkLimit(room);
      const shrinkable = cells.every((c) => need(c) <= room || (c.img && room - c.fixedH >= c.ih * minK));
      if (shrinkable) cells.forEach((c) => need(c) > room && c.shrinkTo(room - c.fixedH));
      else if (y > TOP + 1) {
        newPage();
        room = BOTTOM - y - tail;
      }
    }
    // Si no hi cap ni en un full en blanc, la imatge s'encongeix
    cells.forEach((c) => c.img && need(c) > room && c.shrinkTo(Math.max(60, room - c.fixedH)));
  };

  /** Dibuixa un pas a partir de (X0, top). Retorna on acaba i el radi del número. */
  const drawStep = (c: Cell, X0: number, top: number): { end: number; R: number } => {
    const { step, n, text, sc, lines, extra, warn, label, noteLines, noteH, img, BAR_H, W } = c;
    pos.set(step.id, { page: pages.length - 1, y: top });
    doc.bookmark(`${n}. ${text.length > 90 ? text.slice(0, 89) + '…' : text}`, pages.length - 1, top - 6, inSection ? 1 : 0);
    let y = top;
    const cx = X0 + (CX - M);
    // Número amb anella i, a sota, la icona del tipus d'acció
    const R = kids ? 15 : 13;
    const cy = y + 15;
    if (sober) {
      page.circle(cx, cy, R, WHITE);
      page.rect(cx - R, cy - R, R * 2, R * 2, { stroke: brand, line: 1.3, radius: R });
      page.text(cx, cy + 4.3, String(n), 11.5, { bold: true, color: brand, align: 'center' });
    } else {
      page.circle(cx, cy, R + 4, tint(sc, 0.16));
      page.circle(cx, cy, R, mix(sc, deepOf(sc), 0.22));
      page.text(cx, cy + (kids ? 5 : 4.5), String(n), kids ? 14 : 12.5, { bold: true, color: WHITE, align: 'center' });
    }
    const kx = cx + R * 0.78;
    const ky = cy + R * 0.82;
    page.circle(kx, ky, 7, WHITE);
    page.rect(kx - 7, ky - 7, 14, 14, { stroke: sober ? LINE : tint(sc, 0.3), line: 0.6, radius: 7 });
    pdfIcon(page, kindIcon(step), kx, ky, 8.4, sober ? MUTED : sc);
    // Instrucció
    let ty = y + 15 + STS * 0.36;
    if (lines.length > 1) ty = y + STS + 4;
    for (const line of lines) {
      page.text(X0 + IND, ty, line, STS, { bold: true, color: INK });
      ty += STL;
    }
    ty += 2;
    for (const ls of extra) {
      page.text(X0 + IND, ty, '›', MS + 1, { bold: true, color: sober ? MUTED : sc });
      for (const l of ls) {
        page.text(X0 + IND + 12, ty, l, MS, { color: INK });
        ty += MSL;
      }
      ty += 3;
    }
    y += c.textH;
    // Consell o avís
    if (noteLines.length) {
      const accent = warn ? WARN : brand;
      if (sober) page.rect(X0 + IND, y, 2.2, noteH, { fill: accent });
      else page.rect(X0 + IND, y, W - IND, noteH, { fill: warn ? [1, 0.984, 0.922] : soft, stroke: warn ? [0.992, 0.902, 0.541] : tint(brand, 0.2), line: 0.6, radius: kids ? 10 : 7 });
      page.circle(X0 + IND + 14, y + 14.5, 6.5, accent);
      page.text(X0 + IND + 14, y + 17.6, warn ? '!' : 'i', 9, { bold: true, color: WHITE, align: 'center' });
      let ny = y + 7 + 10.5;
      noteLines.forEach((l, k) => {
        const x = X0 + IND + 28;
        if (k === 0 && l.startsWith(label)) {
          page.text(x, ny, label, 10, { bold: true, color: INK });
          page.text(x + textWidth(label + ' ', 10, true), ny, l.slice(label.length + 1), 10, { color: INK });
        } else page.text(x, ny, l, 10, { color: INK });
        ny += 13.5;
      });
      y += noteH + 8;
    }
    // Imatge: dins d'una finestra de navegador (moderna), amb una vora de color (infantil) o simple (sòbria)
    if (img) {
      const { iw, ih } = c;
      const fx = X0 + IND;
      const fw = iw;
      const fh = BAR_H + ih;
      const rad = kids ? 12 : sober ? 2 : 7;
      if (BAR_H) page.rect(fx, y, fw, fh, { fill: BAR, radius: rad });
      page.image({ data: img.bytes, pxW: img.w, pxH: img.h }, fx, y + BAR_H, iw, ih, { x: fx, y, w: fw, h: fh, radius: rad });
      if (BAR_H) {
        page.line(fx, y + BAR_H, fx + fw, y + BAR_H, FRAME, 0.6);
        const dot = BAR_H / 6.2;
        ([[0.988, 0.647, 0.647], [0.988, 0.827, 0.302], [0.525, 0.937, 0.675]] as Rgb[]).forEach((col, k) => page.circle(fx + 10 + k * dot * 3, y + BAR_H / 2, dot, col));
        const host = hosts.get(step.id);
        if (host) {
          const hx = fx + 10 + dot * 9 + 4;
          const hw = Math.min(textWidth(host, 6.8, true) + 16, fw * 0.6);
          page.rect(hx, y + (BAR_H - 9) / 2, hw, 9, { fill: WHITE, radius: 4.5 });
          page.text(hx + 8, y + (BAR_H - 9) / 2 + 7, host.length > 60 ? host.slice(0, 59) + '…' : host, 6.8, { bold: true, color: MUTED });
        }
      }
      if (kids) page.rect(fx, y, fw, fh, { stroke: tint(sc, 0.45), line: 2, radius: rad });
      else page.rect(fx, y, fw, fh, { stroke: sober ? LINE : FRAME, line: sober ? 0.6 : 0.8, radius: rad });
      y += fh + 12;
    }
    return { end: y, R };
  };

  const isLast = (i: number) => !guide.steps.slice(i + 1).some((s) => !isSection(s));
  /** Quant es pot encongir una imatge: si queda molt de full (més d'una quarta part), més, per no deixar-hi un gran buit en blanc. */
  function shrinkLimit(room: number): number {
    return room > (BOTTOM - TOP) / 4 ? 0.5 : 0.7;
  }
  /** Alçada mínima d'un pas (amb la imatge tan encongida com es permet): un apartat no es queda sol al final d'un full. */
  const minHeight = (step: Step | undefined, k = 0.7): number => {
    if (!step || isSection(step)) return 0;
    const W = two ? COLW : CW;
    const lines = wrap(stepText(step, guide.lang) || ' ', STS, W - IND, true).length + moreOf(step).reduce((a, l) => a + wrap(l, MS, W - IND - 12).length, 0);
    const note = step.note?.text.trim() ? wrap(step.note.text.trim(), 10, W - IND - 34).length * 13.5 + 22 : 0;
    const img = images.get(step.id);
    const ih = img ? Math.min((two ? 70 : 90) * MM, ((W - IND) * img.h) / img.w) * k + (st === 'modern' ? 16 : 0) + 12 : 0;
    return Math.max(kids ? 36 : 32, lines * STL + 12) + note + ih;
  };
  guide.steps.forEach((step, i) => {
    const text = stepText(step, guide.lang);
    // Apartat: un subtítol que sempre va amb el pas següent
    if (isSection(step)) {
      const SS = kids ? 17 : 16;
      const lines = wrap(text.trim() || '…', SS, CW - 24, true);
      const h = lines.length * (SS + 5) + (kids ? 22 : 16);
      const after = BOTTOM - y - h - 16;
      if (h + 16 + minHeight(guide.steps[i + 1], shrinkLimit(after)) > BOTTOM - y && y > TOP + 1) newPage();
      pos.set(step.id, { page: pages.length - 1, y });
      doc.bookmark(text.trim() || '…', pages.length - 1, y - 6, 0);
      inSection = true;
      const top = y + 4;
      if (kids) page.rect(M, top, CW, h, { fill: tint(brand, 0.14), radius: 12 });
      else if (!sober) page.rect(M, top + 3, 4, h - 6, { fill: brand, radius: 2 });
      let ty = top + (kids ? 11 : 7);
      for (const line of lines) {
        ty += SS;
        page.text(M + (sober ? 0 : 16), ty, line, SS, { bold: true, color: sober ? INK : deepOf(brand) });
        ty += 5;
      }
      if (sober) page.line(M, top + h, M + CW, top + h, brand, 0.9);
      y = top + h + 12;
      return;
    }
    // Pas: en una sola columna o, en la disposició de dues columnes, en files de dos (1 | 2, 3 | 4...)
    if (two) {
      if (paired.has(step.id)) return;
      const next = guide.steps[i + 1];
      const partner = next && !isSection(next) ? next : undefined;
      const cells = [measure(step, COLW)];
      if (partner) {
        cells.push(measure(partner, COLW));
        paired.add(partner.id);
      }
      fitRow(cells, isLast(partner ? i + 1 : i) ? 66 : 0);
      const top = y;
      const ends = cells.map((c, k) => drawStep(c, M + k * (COLW + GAP), top));
      y = Math.max(...ends.map((e) => e.end)) + 14;
      return;
    }
    const c = measure(step, CW);
    fitRow([c], isLast(i) ? 66 : 0);
    const top = y;
    const { end, R } = drawStep(c, M, top);
    y = end;
    // Camí fins al pas següent (o fins a la cloenda): punts, petjades o una línia fina
    const from = top + R + 21;
    const to = Math.min(y + 10, BOTTOM);
    if (kids) {
      let k = 0;
      for (let fy = from + 8; fy < to - 6; fy += 26, k++) pdfFoot(page, CX + (k % 2 ? -4.2 : 4.2), fy, 180, 0.17, k % 2 === 0, tint(c.sc, 0.45));
    } else if (sober) page.line(CX, top + R + 18, CX, to - 2, LINE, 0.8);
    else page.line(CX, top + 36, CX, to, tint(brand, 0.42), 1.4, [0.1, 4.2]);
    y += 14;
  });

  // Cloenda
  if (stepCount(guide)) {
    if (y + 50 > BOTTOM) newPage();
    const cy = y + 22;
    if (sober) {
      page.circle(CX, cy, 14, WHITE);
      page.rect(CX - 14, cy - 14, 28, 28, { stroke: brand, line: 1.3, radius: 14 });
      pdfFlag(page, CX, cy, 14, brand);
      page.text(M + IND, y + 19, d.doneTitle, 13, { bold: true, color: INK });
      page.text(M + IND, y + 33.5, d.doneText, 10, { color: [0.28, 0.33, 0.41] });
    } else {
      page.circle(CX, cy, 18, tint(brand, 0.16));
      page.circle(CX, cy, 14, mix(brand, deepOf(brand), 0.22));
      if (kids) page.shapes(svgShapes(`<path d="${starPath(CX, cy, 9.5)}"/>`, IDENTITY, { fill: true, stroke: false }), STAR);
      else pdfFlag(page, CX, cy, 14);
      page.rect(M + IND, y + 2, CW - IND, 40, { fill: soft, radius: kids ? 12 : 8 });
      page.text(M + IND + 14, y + 19, d.doneTitle, kids ? 14 : 13, { bold: true, color: INK });
      page.text(M + IND + 14, y + 33.5, d.doneText, 10, { color: [0.28, 0.33, 0.41] });
    }
  }

  // Índex, amb enllaços a cada pas i el número de pàgina
  if (tocH && tocY + tocH < BOTTOM - 120) {
    const p0 = pages[0];
    if (sober) {
      p0.line(M, tocY, M + CW, tocY, LINE, 0.8);
      p0.line(M, tocY + tocH, M + CW, tocY + tocH, LINE, 0.8);
    } else p0.rect(M, tocY, CW, tocH, { fill: kids ? tint(brand, 0.08) : [0.98, 0.976, 0.992], stroke: kids ? tint(brand, 0.22) : LINE, line: 0.6, radius: kids ? 14 : 10 });
    const pad = sober ? 0 : 16;
    pdfIcon(p0, 'toc', M + pad + 6, tocY + 19, 11, brand);
    p0.text(M + pad + 17, tocY + 22.5, d.contents.toUpperCase(), 8.5, { bold: true, color: brand });
    const rows = Math.ceil(toc.length / tocCols);
    const colW = (CW - pad * 2 - (tocCols - 1) * 22) / tocCols;
    toc.forEach((e, k) => {
      const col = Math.floor(k / rows);
      const row = k % rows;
      const x = M + pad + col * (colW + 22);
      const ry = tocY + 36 + row * ROW + 10;
      const at = pos.get(e.id);
      const num = e.section ? (e.range ? (e.range[0] === e.range[1] ? String(e.range[0]) : `${e.range[0]}–${e.range[1]}`) : '') : String(e.n);
      const numW = e.section ? 38 : 20;
      const pg = at ? String(at.page + 1) : '';
      p0.text(x, ry, num, 9, { bold: true, color: brand });
      const avail = colW - numW - 22;
      const label = fit(e.text, 9.5, avail, e.section);
      p0.text(x + numW, ry, label, 9.5, { bold: e.section, color: INK });
      // Línia de punts fins al número de pàgina
      const lx = x + numW + textWidth(label, 9.5, e.section) + 4;
      if (colW - (lx - x) > 30) p0.line(lx, ry, x + colW - 16, ry, LINE, 0.8, [0.1, 2.6]);
      p0.text(x + colW, ry, pg, 9, { color: MUTED, align: 'right' });
      if (at) p0.linkTo(x - 2, ry - 10.5, colW + 4, ROW - 1, at.page, at.y - 8);
    });
  }

  // Peu de cada full
  const total = pages.length;
  pages.forEach((p, i) => {
    const fy = PH - 9 * MM;
    p.line(M, fy - 12, M + CW, fy - 12, LINE, 0.6);
    if (i < total - 1) p.circle(M + 3, fy - 3, 3, brand);
    else pdfFootMark(p, M - 2.5, fy - 10, 12, brand);
    p.text(PW - M, fy, d.pageOf(i + 1, total), 8.5, { color: MUTED, align: 'right' });
    if (i < total - 1) {
      const t = titleOf(guide);
      p.text(M + 11, fy, t.length > 70 ? t.slice(0, 69) + '…' : t, 8.5, { color: MUTED });
      return;
    }
    // Últim full: al peu, en lloc del títol, la menció discreta de l'extensió amb què s'ha fet la guia
    const SZ = 8.5;
    const sep = '  ·  ';
    let x = M + 11;
    p.text(x, fy, d.madeWith, SZ, { color: MUTED });
    x += textWidth(d.madeWith, SZ);
    p.text(x, fy, sep, SZ, { color: MUTED });
    x += textWidth(sep, SZ);
    const w = textWidth(HOME_SHORT, SZ, true);
    p.text(x, fy, HOME_SHORT, SZ, { bold: true, color: mix(brand, [0.2, 0.25, 0.33], 0.3) });
    p.link(x - 1, fy - 8, w + 2, 11, HOME_LINK);
  });
  return doc.finish();
}

// ─── Word (.docx) ────────────────────────────────────────────────────────────────────────

/** Color de la guia barrejat amb blanc (fons suaus del Word), en hexadecimal sense «#». */
function softHex(c: string, t = 0.12): string {
  return tint(hexToRgb(c), t).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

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
  const st = styleOf(guide);
  if (st === 'sober') {
    // Sòbria: sense fons de color, amb una línia del color de la guia a sota
    body.push(`<w:p><w:pPr><w:keepNext/><w:spacing w:after="40"/></w:pPr>${run(d.kicker.toUpperCase(), { bold: true, color, size: 17, spacing: 30 })}</w:p>`);
    body.push(`<w:p><w:pPr><w:keepNext/><w:spacing w:after="60"/></w:pPr>${run(titleOf(guide), { bold: true, color: '111827', size: 44 })}</w:p>`);
    body.push(`<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="8" w:color="${color}"/></w:pBdr></w:pPr>${run(metaLine(guide), { color: '64748B', size: 19 })}</w:p>`);
  } else {
    // Moderna i infantil: clara i fina, amb un filet del color de la guia a dalt i una línia suau a baix
    const deepHex = mix(hexToRgb(guide.color), [0.07, 0.09, 0.16], 0.6).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
    body.push(`<w:p><w:pPr><w:keepNext/><w:pBdr><w:top w:val="single" w:sz="24" w:space="10" w:color="${color}"/></w:pBdr><w:spacing w:after="40"/></w:pPr>${run(d.kicker.toUpperCase(), { bold: true, color, size: 17, spacing: 30 })}</w:p>`);
    body.push(`<w:p><w:pPr><w:keepNext/><w:spacing w:after="80"/></w:pPr>${run(titleOf(guide), { bold: true, color: deepHex, size: st === 'kids' ? 48 : 44 })}</w:p>`);
    body.push(`<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="8" w:color="${softHex(guide.color, 0.3)}"/></w:pBdr></w:pPr>${run(metaLine(guide), { color: '64748B', size: 19 })}</w:p>`);
  }
  body.push(`<w:p><w:pPr><w:spacing w:after="160"/></w:pPr></w:p>`);
  if (guide.intro.trim()) for (const para of guide.intro.trim().split(/\n+/)) body.push(`<w:p><w:pPr><w:spacing w:after="160"/></w:pPr>${run(para, { color: '334155', size: 23 })}</w:p>`);
  let n = 0;
  const nums = numbering(guide);
  const two = guide.columns === 2;
  /** Paràgrafs d'un pas: el número i la instrucció, el consell i la imatge. En dues columnes, més estrets. */
  const stepXml = (step: Step): string => {
    const text = stepText(step, guide.lang);
    const i = nums.get(step.id)! - 1;
    const ind = two ? 567 : 680;
    const out: string[] = [];
    const numColor = st === 'kids' ? kidsColor(guide.color, i + 1).replace('#', '').toUpperCase() : color;
    out.push(
      `<w:p><w:pPr><w:pStyle w:val="Heading2"/><w:keepNext/><w:tabs><w:tab w:val="left" w:pos="${ind}"/></w:tabs><w:ind w:left="${ind}" w:hanging="${ind}"/></w:pPr>${st === 'sober' ? run(`${i + 1}.`, { bold: true, color }) : run(` ${i + 1} `, { bold: true, color: 'FFFFFF', shade: numColor })}<w:r><w:tab/></w:r>${run(text, { bold: true, ...(st === 'kids' ? { size: two ? 24 : 28 } : two ? { size: 21 } : {}) })}</w:p>`,
    );
    for (const l of moreOf(step))
      out.push(`<w:p><w:pPr><w:keepNext/><w:tabs><w:tab w:val="left" w:pos="${ind + 280}"/></w:tabs><w:ind w:left="${ind + 280}" w:hanging="280"/><w:spacing w:after="60"/></w:pPr>${run('›', { bold: true, color: numColor })}<w:r><w:tab/></w:r>${run(l, { size: two ? 20 : 22 })}</w:p>`);
    if (step.note?.text.trim()) {
      const warn = step.note.kind === 'warn';
      out.push(
        `<w:p><w:pPr><w:keepNext/><w:ind w:left="${ind}"/><w:shd w:val="clear" w:color="auto" w:fill="${warn ? 'FEF3C7' : 'F1EDFE'}"/><w:pBdr><w:left w:val="single" w:sz="18" w:space="6" w:color="${warn ? 'D97706' : color}"/></w:pBdr></w:pPr>${run(`${warn ? d.warn : d.tip}: `, { bold: true })}${run(step.note.text.trim())}</w:p>`,
      );
    }
    const img = images.get(step.id);
    if (img) {
      n++;
      const rid = `rId${100 + n}`;
      const file = `pas-${String(i + 1).padStart(2, '0')}.jpeg`;
      media.push({ name: `word/media/${file}`, data: img.bytes });
      rels.push(`<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${file}"/>`);
      const mw = two ? 7.2 * EMU_CM : maxW;
      const mh = two ? 6 * EMU_CM : maxH;
      let cx = mw;
      let cy = Math.round((cx * img.h) / img.w);
      if (cy > mh) {
        cy = mh;
        cx = Math.round((cy * img.w) / img.h);
      }
      out.push(
        `<w:p><w:pPr><w:ind w:left="${ind}"/><w:spacing w:after="${two ? 240 : 360}"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="${xml(d.stepN(i + 1))}" descr="${xml(text)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="${file}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:ln w="9525"><a:solidFill><a:srgbClr val="D6DEE8"/></a:solidFill></a:ln></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`,
      );
    } else out.push('<w:p/>');
    return out.join('');
  };
  // Dues columnes: una taula sense vores per a cada tram entre apartats, amb dos passos a cada fila (1 | 2, 3 | 4...)
  const HALF = 4933;
  const cell = (x: string) => `<w:tc><w:tcPr><w:tcW w:w="${HALF}" w:type="dxa"/></w:tcPr>${x || '<w:p/>'}</w:tc>`;
  let row: Step[] = [];
  let rows: string[] = [];
  const flushRows = () => {
    if (row.length) rows.push(`<w:tr><w:trPr><w:cantSplit/></w:trPr>${cell(stepXml(row[0]))}${cell(row[1] ? stepXml(row[1]) : '')}</w:tr>`);
    row = [];
    if (rows.length)
      body.push(
        `<w:tbl><w:tblPr><w:tblW w:w="${HALF * 2}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="284" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="${HALF}"/><w:gridCol w:w="${HALF}"/></w:tblGrid>${rows.join('')}</w:tbl><w:p/>`,
      );
    rows = [];
  };
  guide.steps.forEach((step) => {
    const text = stepText(step, guide.lang);
    if (isSection(step)) {
      if (two) flushRows();
      body.push(`<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:keepNext/>${st === 'sober' ? `<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="4" w:color="${color}"/></w:pBdr>` : st === 'kids' ? `<w:shd w:val="clear" w:color="auto" w:fill="${softHex(guide.color)}"/>` : ''}</w:pPr>${run(text.trim() || '…', { bold: true, color: st === 'sober' ? '111827' : color })}</w:p>`);
      return;
    }
    if (!two) {
      body.push(stepXml(step));
      return;
    }
    row.push(step);
    if (row.length === 2) {
      rows.push(`<w:tr><w:trPr><w:cantSplit/></w:trPr>${cell(stepXml(row[0]))}${cell(stepXml(row[1]))}</w:tr>`);
      row = [];
    }
  });
  if (two) flushRows();
  if (stepCount(guide))
    body.push(
      `<w:p><w:pPr><w:keepLines/><w:ind w:left="680"/><w:pBdr>${['top', 'left', 'bottom', 'right'].map((side) => `<w:${side} w:val="single" w:sz="4" w:space="8" w:color="F1EDFE"/>`).join('')}</w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="F1EDFE"/><w:spacing w:before="120"/></w:pPr>${run(st === 'kids' ? '\u2605 ' : '\u2713 ', { bold: true, color, size: 28 })}${run(d.doneTitle, { bold: true, size: 26 })}<w:r><w:br/></w:r>${run(d.doneText, { color: '475569' })}</w:p>`,
    );
  // Menció final, discreta i centrada, amb l'enllaç a la web de Pas a pas
  rels.push(`<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${HOME_LINK}" TargetMode="External"/>`);
  body.push(
    `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="480"/></w:pPr>${run(`${d.madeWith} · `, { color: '94A3B8', size: 16 })}<w:hyperlink r:id="rId3">${run(HOME_SHORT, { bold: true, color, size: 16 })}</w:hyperlink></w:p>`,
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
    `<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="30"/><w:szCs w:val="30"/><w:color w:val="111827"/></w:rPr></w:style>` +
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

/** Rang de passos d'un apartat per a l'índex («3–7»). */
const rangeText = (r?: [number, number]) => (!r ? '' : r[0] === r[1] ? String(r[0]) : `${r[0]}–${r[1]}`);

export function buildHtml(guide: Guide, images: Images): string {
  const d = docText(guide.lang);
  const c = guide.color;
  const st = styleOf(guide);
  const hosts = hostsOf(guide);
  const nums = numbering(guide);
  let sec = 0;
  const anchor = (s: Step) => (isSection(s) ? `apartat-${guide.steps.filter(isSection).indexOf(s) + 1}` : `pas-${nums.get(s.id)}`);
  const steps = guide.steps
    .map((s) => {
      const text = stepText(s, guide.lang);
      if (isSection(s)) {
        sec++;
        return `<li class="section" id="apartat-${sec}"><h2>${html(text.trim() || '…')}</h2></li>`;
      }
      const n = nums.get(s.id)!;
      const img = images.get(s.id);
      const warn = s.note?.kind === 'warn';
      const note = s.note?.text.trim()
        ? `<p class="note${warn ? ' warn' : ''}">${icon(warn ? 'warn' : 'tip', 16)}<span><strong>${html(warn ? d.warn : d.tip)}:</strong> ${html(s.note.text.trim())}</span></p>`
        : '';
      const host = hosts.get(s.id);
      const mp = img && guide.showMark ? markPoint(s, guide.imageMode) : null;
      const shot = img
        ? `<figure class="shot"><div class="bar" aria-hidden="true"><i></i><i></i><i></i>${host ? `<span class="addr">${icon('lock', 11)}<span>${html(host)}</span></span>` : ''}</div><div class="pic"><img src="${dataUrl(img)}" width="${img.w}" height="${img.h}" alt="${html(text)}" loading="lazy" />${mp ? `<span class="ping" style="left:${mp.x}%;top:${mp.y}%" aria-hidden="true"></span>` : ''}</div></figure>`
        : '';
      const color = st === 'kids' ? ` style="--sc:${kidsColor(c, n)}"` : '';
      const more = moreOf(s);
      const extra = more.length ? `<ul class="more">${more.map((l) => `<li>${html(l)}</li>`).join('')}</ul>` : '';
      return `<li class="step" id="pas-${n}"${color}><div class="rail"><span class="num">${n}<span class="kind">${icon(kindIcon(s), 13)}</span></span></div><div class="body"><p class="text">${html(text)}</p>${extra}${note}${shot}</div></li>`;
    })
    .join('\n');
  const toc = tocOf(guide, (s) => stepText(s, guide.lang));
  const tocHtml = toc.length
    ? `<nav class="toc" aria-label="${html(d.contents)}"><p class="toc-h">${icon('toc', 16)}<span>${html(d.contents)}</span></p><ol class="${toc.length > 10 && !toc[0].section ? 'two' : ''}">${toc
        .map((e) => {
          const s = guide.steps.find((x) => x.id === e.id)!;
          return `<li${e.section ? ' class="sec"' : ''}><a href="#${anchor(s)}"><b>${e.section ? rangeText(e.range) : e.n}</b><span>${html(e.text)}</span></a></li>`;
        })
        .join('')}</ol></nav>`
    : '';
  const pills = [['steps', d.count(stepCount(guide))], ['calendar', d.date(new Date(guide.updatedAt || Date.now()))], ...(guide.author.trim() ? [['user', guide.author.trim()]] : [])]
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
html { scroll-behavior: smooth; }
body { margin: 0; background: #f3f1f9; color: #111827; font: 16px/1.5 Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
main { max-width: 880px; margin: 34px auto; background: #fff; border-radius: 22px; box-shadow: 0 1px 2px rgba(17,24,39,.05), 0 18px 50px rgba(46,16,101,.1); }
.ico { flex-shrink: 0; display: block; }
header { position: relative; overflow: hidden; border-radius: 22px 22px 0 0; padding: 28px 44px 24px; color: #111827; background: linear-gradient(180deg, color-mix(in srgb, var(--c) 6%, #fff), #fff 88%); box-shadow: inset 0 4px 0 var(--c); border-bottom: 1px solid color-mix(in srgb, var(--c) 14%, #e5e7eb); }
.cover-art { position: absolute; right: -2px; bottom: 0; width: 225px; height: 120px; color: var(--c); }
.foot-mark { display: block; flex-shrink: 0; }
.kicker { position: relative; margin: 0 0 8px; display: flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 800; letter-spacing: .13em; text-transform: uppercase; color: var(--c); }
h1 { position: relative; margin: 0; max-width: calc(100% - 220px); font-size: 34px; line-height: 1.15; letter-spacing: -.02em; color: color-mix(in srgb, var(--c) 40%, #111827); }
.meta { position: relative; display: flex; flex-wrap: wrap; gap: 8px; max-width: calc(100% - 230px); margin-top: 14px; }
.pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 11px 4px 8px; border-radius: 99px; background: #fff; border: 1px solid color-mix(in srgb, var(--c) 20%, #fff); color: color-mix(in srgb, var(--c) 50%, #334155); font-size: 13px; font-weight: 600; }
.pill .ico { color: var(--c); }
.content { padding: 26px 44px 34px; }
.intro { margin: 0 0 10px; font-size: 17px; line-height: 1.6; color: #334155; white-space: pre-line; }
.toc { margin: 14px 0 8px; padding: 14px 18px 12px; border-radius: 16px; background: #faf9fd; border: 1px solid #ebe7f5; }
.toc-h { display: flex; align-items: center; gap: 8px; margin: 0 0 6px; color: var(--c); font-size: 12px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
.toc ol { list-style: none; margin: 0; padding: 0; }
.toc ol.two { columns: 2; column-gap: 26px; }
.toc li { break-inside: avoid; }
.toc a { display: flex; align-items: baseline; gap: 10px; padding: 4px 8px; margin: 0 -8px; border-radius: 9px; color: inherit; text-decoration: none; font-size: 15px; }
.toc a:hover, .toc a:focus-visible { background: var(--soft); }
.toc b { flex-shrink: 0; min-width: 22px; color: var(--c); font-variant-numeric: tabular-nums; }
.toc span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.toc .sec span { font-weight: 700; }
.toc .sec b { min-width: 46px; }
ol.steps { list-style: none; margin: 0; padding: 0; }
.step, .section { scroll-margin-top: 18px; }
.section h2 { margin: 26px 0 4px; padding: 4px 0 4px 16px; border-left: 4px solid var(--c); font-size: 22px; line-height: 1.25; color: color-mix(in srgb, var(--c) 62%, #1b1034); }
.step { --sc: var(--c); display: grid; grid-template-columns: 52px 1fr; gap: 16px; padding: 18px 0 20px; break-inside: avoid; }
.rail { position: relative; display: flex; justify-content: center; }
.rail::before { content: ''; position: absolute; left: calc(50% - 1px); top: 50px; bottom: -40px; border-left: 2px dashed color-mix(in srgb, var(--sc) 32%, #fff); }
.step:has(+ .section) .rail::before { bottom: -6px; }
.num { position: relative; width: 44px; height: 44px; border-radius: 50%; color: #fff; font-weight: 800; font-size: 18px; display: grid; place-items: center; background: linear-gradient(140deg, var(--sc), color-mix(in srgb, var(--sc) 58%, #1b1034)); box-shadow: 0 0 0 5px color-mix(in srgb, var(--sc) 9%, #fff), 0 6px 16px color-mix(in srgb, var(--sc) 32%, transparent); }
.kind { position: absolute; right: -8px; bottom: -6px; width: 23px; height: 23px; border-radius: 50%; background: #fff; color: var(--sc); display: grid; place-items: center; box-shadow: 0 1px 4px rgba(15,23,42,.2); }
.body { min-width: 0; }
.text { margin: 9px 0 0; font-weight: 700; font-size: 18px; line-height: 1.4; }
.more { list-style: none; margin: 6px 0 0; padding: 0; }
.more li { position: relative; padding-left: 20px; margin-top: 3px; font-size: 16.5px; line-height: 1.45; }
.more li::before { content: '›'; position: absolute; left: 4px; top: -1px; color: var(--c); font-weight: 800; font-size: 19px; }
.st-kids .more li::before { color: var(--sc, var(--c)); }
.cols-2 .more li { font-size: 14.5px; }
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
.pic { position: relative; }
.shot img { display: block; width: 100%; height: auto; }
/* Ones al punt del clic */
.ping { position: absolute; width: 0; height: 0; pointer-events: none; }
.ping::before, .ping::after { content: ''; position: absolute; left: -26px; top: -26px; width: 52px; height: 52px; border-radius: 50%; border: 3px solid var(--c); box-shadow: 0 0 0 2px rgba(255,255,255,.75); opacity: 0; animation: ping 2.6s cubic-bezier(.2,.6,.35,1) infinite; }
.ping::after { animation-delay: 1.3s; }
@keyframes ping { 0% { transform: scale(.3); opacity: 0; } 12% { opacity: .95; } 100% { transform: scale(1.9); opacity: 0; } }
.finish { display: grid; grid-template-columns: 52px 1fr; gap: 16px; align-items: center; padding-top: 18px; }
.badge { justify-self: center; width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(140deg, var(--c), var(--deep)); box-shadow: 0 0 0 5px var(--soft); }
.badge .ico { fill: currentColor; }
.finish div { padding: 13px 18px; border-radius: 14px; background: var(--soft); }
.finish strong { display: block; font-size: 18px; }
.finish span { color: #475569; font-size: 15px; }
footer { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6px; margin: 0 44px; padding: 16px 0 24px; border-top: 1px solid #eef0f4; color: #94a3b8; font-size: 12.5px; }
footer .foot-mark { color: var(--c); opacity: .8; }
footer a { color: color-mix(in srgb, var(--c) 70%, #334155); font-weight: 600; text-decoration: none; }
footer a:hover { text-decoration: underline; }
/* Estil sobri: per imprimir, sense fons de color */
.st-sober body, body.st-sober { background: #f5f5f7; }
.st-sober main { box-shadow: 0 1px 3px rgba(15,23,42,.08); border-radius: 12px; }
.st-sober header { background: #fff; box-shadow: none; color: #111827; border-radius: 12px 12px 0 0; padding-bottom: 22px; border-bottom: 2px solid var(--c); margin: 0 44px; padding-left: 0; padding-right: 0; }
.st-sober .kicker { color: var(--c); }
.st-sober h1, .st-sober .meta { max-width: none; }
.st-sober h1 { font-size: 32px; color: #111827; }
.st-sober .pill { background: none; border: 0; padding: 0 10px 0 0; color: #64748b; }
.st-sober .num { background: #fff; color: var(--c); border: 2px solid var(--c); box-shadow: none; width: 40px; height: 40px; font-size: 17px; }
.st-sober .kind { color: #64748b; box-shadow: 0 0 0 1px #cbd5e1; }
.st-sober .rail::before { border-left: 1px solid #e2e8f0; left: 50%; top: 48px; }
.st-sober .shot { border-radius: 4px; box-shadow: none; border-color: #d1d5db; }
.st-sober .bar { display: none; }
.st-sober .note { background: none; border: 0; border-left: 3px solid var(--c); border-radius: 0; }
.st-sober .note.warn { border-left-color: #f59e0b; }
.st-sober .section h2 { border-left: 0; padding: 0 0 6px; border-bottom: 1px solid var(--c); color: #111827; }
.st-sober .toc { background: none; border-width: 1px 0; border-radius: 0; padding-left: 0; padding-right: 0; }
.st-sober .badge { background: #fff; color: var(--c); border: 2px solid var(--c); box-shadow: none; }
.st-sober .badge .ico { fill: none; }
.st-sober .finish div { background: none; padding-left: 0; }
/* Estil infantil: petjades, colors vius i formes rodones */
.st-kids { font-family: Nunito, 'Arial Rounded MT Bold', 'Segoe UI', system-ui, sans-serif; }
.st-kids main { border-radius: 28px; }
.st-kids header { border-radius: 28px 28px 0 0; }
.st-kids h1 { font-size: 38px; }
.st-kids .num { width: 50px; height: 50px; font-size: 21px; }
.st-kids .step { grid-template-columns: 58px 1fr; }
.st-kids .rail::before { border: 0; width: 28px; left: calc(50% - 14px); top: 60px; bottom: -30px; background: color-mix(in srgb, var(--sc) 40%, #fff); -webkit-mask: ${FEET_MASK} repeat-y center top / 28px 56px; mask: ${FEET_MASK} repeat-y center top / 28px 56px; }
.st-kids .text { font-size: 20px; margin-top: 11px; }
.st-kids .shot { border: 3px solid color-mix(in srgb, var(--sc) 35%, #fff); border-radius: 20px; box-shadow: none; }
.st-kids .bar { display: none; }
.st-kids .note { border-radius: 16px; }
.st-kids .section h2 { border: 0; padding: 12px 18px; border-radius: 16px; background: color-mix(in srgb, var(--c) 13%, #fff); }
.st-kids .toc { border-radius: 20px; }
.st-kids .badge .ico { color: #fde68a; }
.st-kids .finish { grid-template-columns: 58px 1fr; }
.st-kids .finish div { border-radius: 18px; }
.st-kids .finish strong { font-size: 21px; }
/* Dues columnes: pas 1 | pas 2, a sota pas 3 | pas 4... */
.cols-2 main { max-width: 1000px; }
.cols-2 ol.steps { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 26px; align-items: start; }
.cols-2 .section { grid-column: 1 / -1; }
.cols-2 .step, .cols-2 .finish, .cols-2.st-kids .step, .cols-2.st-kids .finish { grid-template-columns: 42px 1fr; gap: 10px; }
.cols-2 .rail::before { display: none; }
.cols-2 .num, .cols-2.st-kids .num, .cols-2.st-sober .num { width: 36px; height: 36px; font-size: 15px; }
.cols-2 .kind { width: 19px; height: 19px; } .cols-2 .kind .ico { width: 11px; height: 11px; }
.cols-2 .text, .cols-2.st-kids .text { font-size: 15.5px; margin-top: 6px; }
.cols-2 .shot { margin-top: 10px; border-radius: 10px; }
.cols-2 .bar { height: 22px; } .cols-2 .bar i { width: 8px; height: 8px; } .cols-2 .addr { height: 16px; font-size: 10.5px; }
@media (max-width: 760px) { .cols-2 ol.steps { display: block; } }
@media print { .cols-2 .shot img { max-height: 70mm; } }
@media (max-width: 640px) { main { margin: 0; border-radius: 0; } header { border-radius: 0; padding: 24px 18px 22px; } h1 { font-size: 27px; max-width: none; } .meta { max-width: none; } .cover-art { width: 150px; height: 80px; opacity: .45; } footer { margin: 0 18px; } .content { padding: 18px 18px 24px; } .step, .finish, .st-kids .step, .st-kids .finish { grid-template-columns: 40px 1fr; gap: 10px; } .num, .st-kids .num, .st-sober .num { width: 34px; height: 34px; font-size: 14px; } .kind { width: 18px; height: 18px; right: -8px; bottom: -6px; } .kind .ico { width: 11px; height: 11px; } .rail::before { top: 40px; } .badge { width: 38px; height: 38px; } .toc ol.two { columns: 1; } .st-sober header { margin: 0 18px; } .st-kids h1 { font-size: 29px; } .st-kids .text { font-size: 18px; } .st-kids .rail::before { top: 44px; } }
@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } .ping { display: none; } }
@media print { html { scroll-behavior: auto; } body { background: #fff; } main { margin: 0; box-shadow: none; border-radius: 0; max-width: none; } header { border-radius: 14px; -webkit-print-color-adjust: exact; print-color-adjust: exact; } .num, .badge, .kind, .note, .finish div, .bar, .toc, .section h2, .rail::before { -webkit-print-color-adjust: exact; print-color-adjust: exact; } .shot { box-shadow: none; } .shot img { max-height: 120mm; width: auto; max-width: 100%; margin: 0 auto; } .ping { display: none; } }
</style>
</head>
<body class="st-${st}${guide.columns === 2 ? ' cols-2' : ''}">
<main>
<header>
${coverArt(st, c)}
<p class="kicker">${footMark(18)}<span>${html(d.kicker)}</span></p>
<h1>${html(titleOf(guide))}</h1>
<div class="meta">${pills}</div>
</header>
<div class="content">
${guide.intro.trim() ? `<p class="intro">${html(guide.intro.trim())}</p>` : ''}
${tocHtml}
<ol class="steps">
${steps}
</ol>
${stepCount(guide) ? `<div class="finish"><span class="badge">${icon(st === 'kids' ? 'star' : 'flag', 22)}</span><div><strong>${html(d.doneTitle)}</strong><span>${html(d.doneText)}</span></div></div>` : ''}
</div>
<footer>${footMark(16)}<span>${html(d.madeWith)}</span><span aria-hidden="true">·</span><a href="${HOME_LINK}">${HOME_SHORT}</a></footer>
</main>
</body>
</html>
`;
}

const mdEscape = (s: string) => s.replace(/([\\`*_[\]#<>|])/g, '\\$1');

export function buildMarkdownZip(guide: Guide, images: Images): Blob {
  const d = docText(guide.lang);
  const files: ZipEntry[] = [];
  const nums = numbering(guide);
  const hasSections = guide.steps.some(isSection);
  const out: string[] = [`# ${mdEscape(titleOf(guide))}`, '', `*${mdEscape(metaLine(guide))}*`, ''];
  if (guide.intro.trim()) out.push(mdEscape(guide.intro.trim()), '');
  guide.steps.forEach((s) => {
    const text = stepText(s, guide.lang);
    if (isSection(s)) {
      out.push(`## ${mdEscape(text.trim() || '…')}`, '');
      return;
    }
    const n = nums.get(s.id)!;
    out.push(`${hasSections ? '###' : '##'} ${n}. ${mdEscape(text)}`, '');
    const more = moreOf(s);
    if (more.length) out.push(...more.map((l) => `- ${mdEscape(l)}`), '');
    if (s.note?.text.trim()) out.push(`> **${s.note.kind === 'warn' ? d.warn : d.tip}:** ${mdEscape(s.note.text.trim())}`, '');
    const img = images.get(s.id);
    if (img) {
      const name = `imatges/pas-${String(n).padStart(2, '0')}.jpg`;
      files.push({ name, data: img.bytes });
      out.push(`![${mdEscape(d.stepN(n))}](${name})`, '');
    }
  });
  if (stepCount(guide)) out.push(`**${mdEscape(d.doneTitle)}** ${mdEscape(d.doneText)}`, '');
  out.push('---', '', `*${d.madeWith} · [${HOME_SHORT}](${HOME_LINK})*`, '');
  return makeZip([{ name: fileName(guide, 'md'), data: out.join('\n') }, ...files]);
}

/** Contingut per enganxar a Google Docs, Classroom, un correu o Word (imatges reduïdes perquè l'enganxada sigui àgil). */
export function buildClipboard(guide: Guide, images: Images): { html: string; text: string } {
  const d = docText(guide.lang);
  const c = guide.color;
  const nums = numbering(guide);
  const parts: string[] = [`<h2>${html(titleOf(guide))}</h2>`];
  const plain: string[] = [titleOf(guide), ''];
  if (guide.intro.trim()) {
    parts.push(`<p>${html(guide.intro.trim())}</p>`);
    plain.push(guide.intro.trim(), '');
  }
  guide.steps.forEach((s) => {
    const text = stepText(s, guide.lang);
    if (isSection(s)) {
      parts.push(`<h3 style="color:${c}">${html(text.trim() || '…')}</h3>`);
      plain.push('', (text.trim() || '…').toUpperCase(), '');
      return;
    }
    const n = nums.get(s.id)!;
    parts.push(`<p><b><span style="color:${c}">${n}.</span> ${html(text)}</b></p>`);
    plain.push(`${n}. ${text}`);
    const more = moreOf(s);
    if (more.length) {
      parts.push(`<ul>${more.map((l) => `<li>${html(l)}</li>`).join('')}</ul>`);
      plain.push(...more.map((l) => `   - ${l}`));
    }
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
  if (stepCount(guide)) {
    parts.push(`<p><b><span style="color:${c}">✓</span> ${html(d.doneTitle)}</b> ${html(d.doneText)}</p>`);
    plain.push('', `${d.doneTitle} ${d.doneText}`);
  }
  parts.push(`<p style="color:#94a3b8;font-size:11px">${html(d.madeWith)} · <a href="${HOME_LINK}" style="color:${c}">${HOME_SHORT}</a></p>`);
  plain.push('', `${d.madeWith} · ${HOME_LINK}`);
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
