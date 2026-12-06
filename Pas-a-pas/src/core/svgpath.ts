// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Converteix dibuixos SVG senzills (camins, cercles, el·lipses i rectangles, amb transformacions) en camins de PDF.
 * Serveix per posar al PDF les mateixes icones i il·lustracions que a l'editor i a la pàgina web.
 * Les coordenades resultants són de la pàgina, des de dalt a l'esquerra (com a la resta del generador).
 */

/** Matriu afí [a b c d e f]: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export type Matrix = [number, number, number, number, number, number];

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** m ∘ n: primer s'aplica n i després m. */
export function compose(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

export const translate = (x: number, y: number): Matrix => [1, 0, 0, 1, x, y];
export const scale = (x: number, y = x): Matrix => [x, 0, 0, y, 0, 0];
export function rotate(deg: number, cx = 0, cy = 0): Matrix {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return compose(translate(cx, cy), compose([c, s, -s, c, 0, 0], translate(-cx, -cy)));
}

/** Llegeix l'atribut `transform` d'SVG (translate, scale, rotate i matrix). */
export function parseTransform(text: string): Matrix {
  let m = IDENTITY;
  for (const [, fn, args] of text.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const v = (args.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number);
    let t: Matrix = IDENTITY;
    if (fn === 'translate') t = translate(v[0] ?? 0, v[1] ?? 0);
    else if (fn === 'scale') t = scale(v[0] ?? 1, v[1] ?? v[0] ?? 1);
    else if (fn === 'rotate') t = rotate(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);
    else if (fn === 'matrix' && v.length === 6) t = v as Matrix;
    m = compose(m, t);
  }
  return m;
}

export interface Shape {
  /** Operadors de camí del PDF (m, l, c, h). */
  d: string;
  fill: boolean;
  stroke: boolean;
}

const num = (v: number) => {
  const r = Math.round(v * 1000) / 1000;
  return Object.is(r, -0) ? '0' : String(r);
};

class PathOut {
  private parts: string[] = [];
  constructor(private readonly m: Matrix) {}
  private pt(x: number, y: number): string {
    const m = this.m;
    return `${num(m[0] * x + m[2] * y + m[4])} ${num(m[1] * x + m[3] * y + m[5])}`;
  }
  move(x: number, y: number): void {
    this.parts.push(`${this.pt(x, y)} m`);
  }
  line(x: number, y: number): void {
    this.parts.push(`${this.pt(x, y)} l`);
  }
  curve(x1: number, y1: number, x2: number, y2: number, x: number, y: number): void {
    this.parts.push(`${this.pt(x1, y1)} ${this.pt(x2, y2)} ${this.pt(x, y)} c`);
  }
  close(): void {
    this.parts.push('h');
  }
  ellipse(cx: number, cy: number, rx: number, ry: number): void {
    const kx = rx * 0.5523;
    const ky = ry * 0.5523;
    this.move(cx + rx, cy);
    this.curve(cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry);
    this.curve(cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy);
    this.curve(cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry);
    this.curve(cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy);
    this.close();
  }
  toString(): string {
    return this.parts.join(' ');
  }
}

/** Arc d'el·lipse (paràmetres d'SVG) convertit en corbes de Bézier cúbiques. */
function arc(out: PathOut, x1: number, y1: number, rx: number, ry: number, phiDeg: number, large: boolean, sweep: boolean, x2: number, y2: number): void {
  if (rx === 0 || ry === 0 || (x1 === x2 && y1 === y2)) {
    out.line(x2, y2);
    return;
  }
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const phi = (phiDeg * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const xp = cos * dx + sin * dy;
  const yp = -sin * dx + cos * dy;
  const lambda = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num2 = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
  const den = rx * rx * yp * yp + ry * ry * xp * xp;
  let coef = Math.sqrt(Math.max(0, num2 / den));
  if (large === sweep) coef = -coef;
  const cxp = (coef * rx * yp) / ry;
  const cyp = (-coef * ry * xp) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const angle = (ux: number, uy: number, vx: number, vy: number) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return a;
  };
  const t1 = angle(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
  let dt = angle((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  const segs = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2)));
  const step = dt / segs;
  const k = (4 / 3) * Math.tan(step / 4);
  const at = (t: number): [number, number, number, number] => {
    const ct = Math.cos(t);
    const st = Math.sin(t);
    // punt i derivada
    return [cx + rx * ct * cos - ry * st * sin, cy + rx * ct * sin + ry * st * cos, -rx * st * cos - ry * ct * sin, -rx * st * sin + ry * ct * cos];
  };
  let t = t1;
  for (let i = 0; i < segs; i++) {
    const [ax, ay, adx, ady] = at(t);
    const [bx, by, bdx, bdy] = at(t + step);
    out.curve(ax + k * adx, ay + k * ady, bx - k * bdx, by - k * bdy, bx, by);
    t += step;
  }
}

/** Converteix l'atribut `d` d'un camí. */
function pathData(out: PathOut, d: string): void {
  const tokens = d.match(/[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? [];
  let i = 0;
  let cmd = '';
  let x = 0, y = 0, sx = 0, sy = 0;
  let lcx = 0, lcy = 0; // últim punt de control (per a S i T)
  let prev = '';
  const n = () => Number(tokens[i++]);
  const isNum = () => i < tokens.length && !/^[a-z]$/i.test(tokens[i]);
  while (i < tokens.length) {
    if (/^[a-z]$/i.test(tokens[i])) cmd = tokens[i++];
    else if (!cmd) break;
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    if (C === 'Z') {
      out.close();
      x = sx;
      y = sy;
      prev = 'Z';
      cmd = '';
      continue;
    }
    if (!isNum()) continue;
    switch (C) {
      case 'M':
        x = ox + n();
        y = oy + n();
        sx = x;
        sy = y;
        out.move(x, y);
        cmd = rel ? 'l' : 'L'; // les parelles següents són línies
        break;
      case 'L':
        x = ox + n();
        y = oy + n();
        out.line(x, y);
        break;
      case 'H':
        x = ox + n();
        out.line(x, y);
        break;
      case 'V':
        y = oy + n();
        out.line(x, y);
        break;
      case 'C': {
        const x1 = ox + n(), y1 = oy + n(), x2 = ox + n(), y2 = oy + n();
        x = ox + n();
        y = oy + n();
        out.curve(x1, y1, x2, y2, x, y);
        lcx = x2;
        lcy = y2;
        break;
      }
      case 'S': {
        const x1 = 'CS'.includes(prev) ? 2 * x - lcx : x;
        const y1 = 'CS'.includes(prev) ? 2 * y - lcy : y;
        const x2 = ox + n(), y2 = oy + n();
        x = ox + n();
        y = oy + n();
        out.curve(x1, y1, x2, y2, x, y);
        lcx = x2;
        lcy = y2;
        break;
      }
      case 'Q':
      case 'T': {
        let qx: number, qy: number;
        if (C === 'Q') {
          qx = ox + n();
          qy = oy + n();
        } else {
          qx = 'QT'.includes(prev) ? 2 * x - lcx : x;
          qy = 'QT'.includes(prev) ? 2 * y - lcy : y;
        }
        const ex = ox + n(), ey = oy + n();
        out.curve(x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), ex + (2 / 3) * (qx - ex), ey + (2 / 3) * (qy - ey), ex, ey);
        lcx = qx;
        lcy = qy;
        x = ex;
        y = ey;
        break;
      }
      case 'A': {
        const rx = n(), ry = n(), rot = n(), la = n(), sw = n();
        const ex = ox + n(), ey = oy + n();
        arc(out, x, y, rx, ry, rot, la !== 0, sw !== 0, ex, ey);
        x = ex;
        y = ey;
        break;
      }
      default:
        i++;
    }
    prev = C === 'M' ? 'L' : C;
  }
}

const attr = (a: string, name: string): string | undefined => new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(a)?.[1];
const numAttr = (a: string, name: string, def = 0) => {
  const v = attr(a, name);
  return v === undefined ? def : Number(v);
};

/**
 * Converteix el marcatge SVG en formes de PDF.
 * `base` situa el dibuix a la pàgina; `fill` i `stroke` són el valor per defecte de les formes
 * (les icones de línia: només traç; les il·lustracions: només farciment).
 */
export function svgShapes(markup: string, base: Matrix, defaults: { fill: boolean; stroke: boolean }): Shape[] {
  const shapes: Shape[] = [];
  // Grups amb transformació (un sol nivell, com els que fem servir)
  const groups: Array<{ m: Matrix; body: string }> = [];
  let rest = markup;
  for (const g of markup.matchAll(/<g\b([^>]*)>([\s\S]*?)<\/g>/g)) {
    groups.push({ m: compose(base, parseTransform(attr(g[1], 'transform') ?? '')), body: g[2] });
    rest = rest.replace(g[0], '');
  }
  groups.unshift({ m: base, body: rest });
  for (const { m: gm, body } of groups) {
    for (const [, tag, a] of body.matchAll(/<(path|circle|ellipse|rect)\b([^>]*?)\/?>/g)) {
      const m = compose(gm, parseTransform(attr(a, 'transform') ?? ''));
      const out = new PathOut(m);
      if (tag === 'path') pathData(out, attr(a, 'd') ?? '');
      else if (tag === 'circle') out.ellipse(numAttr(a, 'cx'), numAttr(a, 'cy'), numAttr(a, 'r'), numAttr(a, 'r'));
      else if (tag === 'ellipse') out.ellipse(numAttr(a, 'cx'), numAttr(a, 'cy'), numAttr(a, 'rx'), numAttr(a, 'ry'));
      else {
        const x = numAttr(a, 'x'), y = numAttr(a, 'y'), w = numAttr(a, 'width'), h = numAttr(a, 'height');
        const r = Math.min(numAttr(a, 'rx', numAttr(a, 'ry')), w / 2, h / 2);
        if (r > 0) {
          const k = r * 0.5523;
          out.move(x + r, y);
          out.line(x + w - r, y);
          out.curve(x + w - r + k, y, x + w, y + r - k, x + w, y + r);
          out.line(x + w, y + h - r);
          out.curve(x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h);
          out.line(x + r, y + h);
          out.curve(x + r - k, y + h, x, y + h - r + k, x, y + h - r);
          out.line(x, y + r);
          out.curve(x, y + r - k, x + r - k, y, x + r, y);
          out.close();
        } else {
          out.move(x, y);
          out.line(x + w, y);
          out.line(x + w, y + h);
          out.line(x, y + h);
          out.close();
        }
      }
      const fillAttr = attr(a, 'fill');
      const strokeAttr = attr(a, 'stroke');
      const fill = fillAttr === undefined ? defaults.fill : fillAttr !== 'none';
      const stroke = strokeAttr === undefined ? defaults.stroke : strokeAttr !== 'none';
      const d = out.toString();
      if (d && (fill || stroke)) shapes.push({ d, fill, stroke });
    }
  }
  return shapes;
}
