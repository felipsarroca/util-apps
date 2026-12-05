// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Composició: uneix les preses de pantalla en una imatge gran, guardada en «rajoles» (canvas de 4096 px d'alçada
 * com a màxim) perquè les pàgines molt llargues no superin els límits del navegador.
 * Les ocultacions es fan directament sobre els píxels: no es poden desfer un cop exportada la imatge.
 */
import type { CaptureMeta, Rect, Redaction } from '../shared/types';

export interface Tile {
  /** Fila inicial (px de la imatge). */
  y: number;
  h: number;
  canvas: HTMLCanvasElement;
}

export interface Patch {
  tile: number;
  x: number;
  y: number;
  data: ImageData;
}

const TILE_PX = 4096;
/** Àrea màxima de la imatge (píxels). Per sobre, es redueix la resolució per no esgotar la memòria. */
export const MAX_AREA = 80_000_000;

export class Composition {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly pxW: number;
  readonly pxH: number;
  readonly tiles: Tile[] = [];

  private constructor(width: number, height: number, scale: number) {
    this.width = width;
    this.height = height;
    this.scale = scale;
    this.pxW = Math.max(1, Math.round(width * scale));
    this.pxH = Math.max(1, Math.round(height * scale));
    for (let y = 0; y < this.pxH; y += TILE_PX) {
      const canvas = document.createElement('canvas');
      canvas.width = this.pxW;
      canvas.height = Math.min(TILE_PX, this.pxH - y);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      this.tiles.push({ y, h: canvas.height, canvas });
    }
  }

  static async load(meta: CaptureMeta, getBlob: (index: number) => Promise<Blob | undefined>, onProgress?: (done: number, total: number) => void): Promise<Composition> {
    const first = meta.shots[0];
    const firstBlob = first ? await getBlob(first.index) : undefined;
    let s0 = 1;
    let firstBmp: ImageBitmap | undefined;
    if (firstBlob) {
      firstBmp = await createImageBitmap(firstBlob);
      s0 = firstBmp.width / first.viewportW;
    }
    const area = meta.width * meta.height * s0 * s0;
    const scale = area > MAX_AREA ? Math.sqrt(MAX_AREA / (meta.width * meta.height)) : s0;
    const comp = new Composition(meta.width, meta.height, scale);
    for (let i = 0; i < meta.shots.length; i++) {
      const shot = meta.shots[i];
      let bmp: ImageBitmap | undefined;
      if (i === 0) bmp = firstBmp;
      else {
        const blob = await getBlob(shot.index);
        if (blob) bmp = await createImageBitmap(blob);
      }
      if (bmp) {
        comp.drawShot(bmp, shot.crop, shot.dest, bmp.width / shot.viewportW);
        bmp.close();
      }
      onProgress?.(i + 1, meta.shots.length);
    }
    for (const f of meta.fills ?? []) comp.fill(f);
    return comp;
  }

  private drawShot(bmp: ImageBitmap, crop: Rect, dest: { x: number; y: number }, ss: number): void {
    const s = this.scale;
    const sx0 = Math.round(crop.x * ss);
    const sy0 = Math.round(crop.y * ss);
    const sx1 = Math.min(bmp.width, Math.round((crop.x + crop.w) * ss));
    const sy1 = Math.min(bmp.height, Math.round((crop.y + crop.h) * ss));
    const dx0 = Math.round(dest.x * s);
    const dy0 = Math.round(dest.y * s);
    const dx1 = Math.round((dest.x + crop.w) * s);
    const dy1 = Math.round((dest.y + crop.h) * s);
    if (sx1 <= sx0 || sy1 <= sy0) return;
    for (const tile of this.tiles) {
      if (dy1 <= tile.y || dy0 >= tile.y + tile.h) continue;
      const ctx = tile.canvas.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bmp, sx0, sy0, sx1 - sx0, sy1 - sy0, dx0, dy0 - tile.y, dx1 - dx0, dy1 - dy0);
    }
  }

  /**
   * Omple una zona buida amb el color més freqüent de la fila de just a sobre (el fons del lateral),
   * perquè un panell desplegat no deixi franges blanques al costat.
   */
  private fill(r: Rect): void {
    const s = this.scale;
    const x0 = Math.max(0, Math.round(r.x * s));
    const x1 = Math.min(this.pxW, Math.round((r.x + r.w) * s));
    const y0 = Math.max(0, Math.round(r.y * s));
    const y1 = Math.min(this.pxH, Math.round((r.y + r.h) * s));
    if (x1 <= x0 || y1 <= y0 || y0 < 1) return;
    const above = y0 - 1;
    const tile = this.tiles.find((t) => above >= t.y && above < t.y + t.h);
    if (!tile) return;
    const row = tile.canvas.getContext('2d')!.getImageData(x0, above - tile.y, x1 - x0, 1).data;
    const keyOf = (i: number) => ((row[i] >> 3) << 10) | ((row[i + 1] >> 3) << 5) | (row[i + 2] >> 3);
    const counts = new Map<number, number>();
    for (let i = 0; i < row.length; i += 4) counts.set(keyOf(i), (counts.get(keyOf(i)) ?? 0) + 1);
    let best = 0;
    let bestN = -1;
    for (const [k, n] of counts) if (n > bestN) [best, bestN] = [k, n];
    // Color mitjà dels píxels del grup més freqüent
    let rr = 0;
    let gg = 0;
    let bb = 0;
    let n = 0;
    for (let i = 0; i < row.length; i += 4) {
      if (keyOf(i) !== best) continue;
      rr += row[i];
      gg += row[i + 1];
      bb += row[i + 2];
      n++;
    }
    const color = n ? `rgb(${Math.round(rr / n)}, ${Math.round(gg / n)}, ${Math.round(bb / n)})` : '#ffffff';
    for (const t of this.tiles) {
      const a = Math.max(y0, t.y);
      const b = Math.min(y1, t.y + t.h);
      if (b <= a) continue;
      const ctx = t.canvas.getContext('2d')!;
      ctx.fillStyle = color;
      ctx.fillRect(x0, a - t.y, x1 - x0, b - a);
    }
  }

  /** Dibuixa la regió (px CSS) de la composició dins de ctx, a la posició i mida indicades (px del destí). */
  draw(ctx: CanvasRenderingContext2D, src: Rect, dx: number, dy: number, dw: number, dh: number): void {
    const s = this.scale;
    const k = dh / (src.h * s); // px destí per px de composició
    const py0 = src.y * s;
    const py1 = (src.y + src.h) * s;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    for (const tile of this.tiles) {
      const a = Math.max(py0, tile.y);
      const b = Math.min(py1, tile.y + tile.h);
      if (b <= a) continue;
      ctx.drawImage(tile.canvas, src.x * s, a - tile.y, src.w * s, b - a, dx, dy + (a - py0) * k, dw, (b - a) * k);
    }
  }

  /** Oculta una zona de manera irreversible. Retorna els píxels anteriors per poder-ho desfer a l'editor. */
  redact(r: Redaction): Patch[] {
    const s = this.scale;
    const x0 = Math.max(0, Math.floor(r.x * s));
    const y0 = Math.max(0, Math.floor(r.y * s));
    const x1 = Math.min(this.pxW, Math.ceil((r.x + r.w) * s));
    const y1 = Math.min(this.pxH, Math.ceil((r.y + r.h) * s));
    const patches: Patch[] = [];
    if (x1 <= x0 || y1 <= y0) return patches;
    this.tiles.forEach((tile, ti) => {
      const a = Math.max(y0, tile.y);
      const b = Math.min(y1, tile.y + tile.h);
      if (b <= a) return;
      const ctx = tile.canvas.getContext('2d', { willReadFrequently: true })!;
      const ty = a - tile.y;
      const before = ctx.getImageData(x0, ty, x1 - x0, b - a);
      patches.push({ tile: ti, x: x0, y: ty, data: before });
      if (r.style === 'solid') {
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(x0, ty, x1 - x0, b - a);
      }
    });
    if (r.style === 'pixel') this.pixelate(x0, y0, x1, y1, Math.max(10, Math.round(12 * s)));
    return patches;
  }

  /** Mosaic de blocs grans: cada bloc pren el color mitjà (es calcula sobre tota la zona, encara que creui rajoles). */
  private pixelate(x0: number, y0: number, x1: number, y1: number, block: number): void {
    for (let by = y0; by < y1; by += block) {
      const bh = Math.min(block, y1 - by);
      for (let bx = x0; bx < x1; bx += block) {
        const bw = Math.min(block, x1 - bx);
        let r = 0;
        let g = 0;
        let b = 0;
        let n = 0;
        for (const tile of this.tiles) {
          const a = Math.max(by, tile.y);
          const e = Math.min(by + bh, tile.y + tile.h);
          if (e <= a) continue;
          const d = tile.canvas.getContext('2d', { willReadFrequently: true })!.getImageData(bx, a - tile.y, bw, e - a).data;
          for (let i = 0; i < d.length; i += 4) {
            r += d[i];
            g += d[i + 1];
            b += d[i + 2];
            n++;
          }
        }
        if (!n) continue;
        const color = `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
        for (const tile of this.tiles) {
          const a = Math.max(by, tile.y);
          const e = Math.min(by + bh, tile.y + tile.h);
          if (e <= a) continue;
          const ctx = tile.canvas.getContext('2d')!;
          ctx.fillStyle = color;
          ctx.fillRect(bx, a - tile.y, bw, e - a);
        }
      }
    }
  }

  restore(patches: Patch[]): void {
    for (const p of patches) this.tiles[p.tile].canvas.getContext('2d')!.putImageData(p.data, p.x, p.y);
  }
}
