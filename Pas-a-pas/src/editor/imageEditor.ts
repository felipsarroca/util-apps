// SPDX-License-Identifier: AGPL-3.0-or-later
/** Editor de la imatge d'un pas: enquadrar, amagar dades i moure la marca. */
import type { Rect, Step, StepImageEdits } from '../shared/types';
import { t, type MsgKey } from '../i18n';

type Tool = 'crop' | 'hide' | 'mark';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const HINTS: Record<Tool, MsgKey> = { crop: 'img_cropHint', hide: 'img_hideHint', mark: 'img_markHint' };

let tool: Tool = 'crop';

export function openImageEditor(step: Step, blob: Blob, number: number, start?: Tool): Promise<StepImageEdits | null> {
  if (start) tool = start;
  const dlg = $('imgDlg') as HTMLDialogElement;
  const img = $('imgRaw') as HTMLImageElement;
  const overlay = $('imgOverlay');
  const noMark = $('imgNoMark') as HTMLInputElement;
  const url = URL.createObjectURL(blob);
  const edits: StepImageEdits = structuredClone(step.edits ?? { hides: [] });
  edits.hides ??= [];
  const vw = step.vw || 1;
  $('imgTitle').textContent = t('img_title', { n: number });
  noMark.checked = !!edits.noMark;
  noMark.disabled = !step.box && !edits.mark;

  let k = 1; // px de pantalla per px CSS de la captura
  const toView = (r: Rect) => ({ left: r.x * k, top: r.y * k, width: r.w * k, height: r.h * k });

  const draw = () => {
    k = img.clientWidth / vw;
    overlay.innerHTML = '';
    const add = (cls: string, r: Rect) => {
      const d = document.createElement('div');
      d.className = `ov ${cls}`;
      const v = toView(r);
      Object.assign(d.style, { left: `${v.left}px`, top: `${v.top}px`, width: `${v.width}px`, height: `${v.height}px` });
      overlay.appendChild(d);
      return d;
    };
    if (!edits.noMark) {
      if (edits.mark) add('mark', edits.mark);
      else if (step.box) add('auto-mark', step.box);
    }
    edits.hides.forEach((h, i) => {
      const d = add('hide', h);
      const x = document.createElement('button');
      x.type = 'button';
      x.textContent = '×';
      x.title = t('close');
      x.addEventListener('pointerdown', (e) => e.stopPropagation());
      x.addEventListener('click', () => {
        edits.hides.splice(i, 1);
        draw();
      });
      d.appendChild(x);
    });
    if (edits.crop) add('crop', edits.crop);
  };

  const setTool = (next: Tool) => {
    tool = next;
    $('imgTools').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === tool)));
    $('imgHint').textContent = t(HINTS[tool]);
  };

  return new Promise((resolve) => {
    const ac = new AbortController();
    const opt = { signal: ac.signal };
    const finish = (result: StepImageEdits | null) => {
      ac.abort();
      URL.revokeObjectURL(url);
      dlg.close();
      resolve(result);
    };
    $('imgTools').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool as Tool), opt));
    noMark.addEventListener('change', () => {
      edits.noMark = noMark.checked;
      draw();
    }, opt);
    $('imgReset').addEventListener('click', () => {
      edits.crop = undefined;
      edits.mark = undefined;
      edits.hides = [];
      edits.noMark = false;
      noMark.checked = false;
      draw();
    }, opt);
    $('imgCancel').addEventListener('click', () => finish(null), opt);
    $('imgDone').addEventListener('click', () => finish(edits), opt);
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      finish(null);
    }, opt);
    window.addEventListener('resize', draw, opt);

    // Arrossegar per dibuixar un requadre amb l'eina activa
    overlay.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      overlay.setPointerCapture(e.pointerId);
      const box = overlay.getBoundingClientRect();
      const sx = (e.clientX - box.left) / k;
      const sy = (e.clientY - box.top) / k;
      const vh = step.vh || img.naturalHeight;
      const ghost = document.createElement('div');
      ghost.className = `ov ${tool === 'crop' ? 'crop' : tool === 'hide' ? 'hide' : 'mark'}`;
      overlay.appendChild(ghost);
      let rect: Rect = { x: sx, y: sy, w: 0, h: 0 };
      const move = (ev: PointerEvent) => {
        const cx = Math.min(Math.max(0, (ev.clientX - box.left) / k), vw);
        const cy = Math.min(Math.max(0, (ev.clientY - box.top) / k), vh);
        rect = { x: Math.min(sx, cx), y: Math.min(sy, cy), w: Math.abs(cx - sx), h: Math.abs(cy - sy) };
        const v = toView(rect);
        Object.assign(ghost.style, { left: `${v.left}px`, top: `${v.top}px`, width: `${v.width}px`, height: `${v.height}px` });
      };
      const up = () => {
        overlay.removeEventListener('pointermove', move);
        overlay.removeEventListener('pointerup', up);
        const r = { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.w), h: Math.round(rect.h) };
        if (r.w >= 8 && r.h >= 8) {
          if (tool === 'crop') edits.crop = r.w >= 40 && r.h >= 30 ? r : edits.crop;
          else if (tool === 'hide') edits.hides.push(r);
          else {
            edits.mark = r;
            edits.noMark = false;
            noMark.checked = false;
            noMark.disabled = false;
          }
        }
        draw();
      };
      overlay.addEventListener('pointermove', move);
      overlay.addEventListener('pointerup', up);
    }, opt);

    setTool(tool);
    img.onload = () => draw();
    img.src = url;
    dlg.showModal();
  });
}
