// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Miniatura 16:9 de la guia (per a la biblioteca i la finestra emergent), feta amb la primera captura útil
 * i amb els seus retocs (les dades amagades també hi surten difuminades).
 */
import { getShot } from '../shared/db';
import type { Guide, Step } from '../shared/types';
import { renderStep } from './render';

const thumbStep = (guide: Guide): Step | undefined => guide.steps.find((s) => s.shot && s.kind !== 'open') ?? guide.steps.find((s) => s.shot);

/** Què determina la miniatura: si canvia (una altra imatge o uns altres retocs), cal tornar-la a fer. */
export function thumbKeyOf(guide: Guide): string {
  const s = thumbStep(guide);
  return s ? JSON.stringify([s.shot, s.edits?.hides ?? [], s.edits?.crop ?? null]) : '';
}

export async function makeThumb(guide: Guide): Promise<Blob | undefined> {
  const step = thumbStep(guide);
  if (!step?.shot) return undefined;
  const blob = await getShot(step.shot);
  if (!blob) return undefined;
  // Només les zones amagades i l'enquadrament triat a mà: sense marca ni indicacions
  const src = await renderStep({ ...step, edits: step.edits ? { hides: step.edits.hides ?? [], crop: step.edits.crop } : undefined }, blob, {
    mode: 'full',
    showMark: false,
    color: guide.color,
    maxWidth: 960,
  });
  const w = 480;
  const h = Math.round((w * 9) / 16);
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d')!;
  const scale = Math.max(w / src.width, h / src.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src as CanvasImageSource, 0, 0, w / scale, h / scale, 0, 0, w, h);
  return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 });
}
