// SPDX-License-Identifier: AGPL-3.0-or-later
/** Miniatura 16:9 de la guia (per a la biblioteca i la finestra emergent), feta amb la primera captura útil. */
import { getShot } from '../shared/db';
import type { Guide } from '../shared/types';

export async function makeThumb(guide: Guide): Promise<Blob | undefined> {
  const step = guide.steps.find((s) => s.shot && s.kind !== 'open') ?? guide.steps.find((s) => s.shot);
  if (!step?.shot) return undefined;
  const blob = await getShot(step.shot);
  if (!blob) return undefined;
  const bmp = await createImageBitmap(blob);
  const w = 480;
  const h = Math.round((w * 9) / 16);
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d')!;
  const scale = Math.max(w / bmp.width, h / bmp.height);
  ctx.drawImage(bmp, 0, 0, w / scale, h / scale, 0, 0, w, h);
  bmp.close();
  return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 });
}
