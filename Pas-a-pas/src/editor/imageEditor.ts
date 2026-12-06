// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Editor de la imatge d'un pas: enquadrar, amagar dades (difuminades), moure la marca
 * i dibuixar-hi indicacions (requadres, fletxes, números amb text i etiquetes). Té el seu propi «Desfés».
 */
import type { Annotation, Rect, Step, StepImageEdits } from '../shared/types';
import { t, type MsgKey } from '../i18n';

export type Tool = 'crop' | 'hide' | 'mark' | 'box' | 'arrow' | 'num' | 'text';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const HINTS: Record<Tool, MsgKey> = {
  crop: 'img_cropHint',
  hide: 'img_hideHint',
  mark: 'img_markHint',
  box: 'img_boxHint',
  arrow: 'img_arrowHint',
  num: 'img_numHint',
  text: 'img_textHint',
};
const SVG = 'http://www.w3.org/2000/svg';
/** Mateixes mides que `drawAnnots` (render.ts), en px CSS de la captura. */
const ANN = { line: 4, arrow: 5, head: 22, r: 17, font: 18, pad: 8 };

let tool: Tool = 'crop';

const measureCtx = document.createElement('canvas').getContext('2d')!;
function textW(text: string): number {
  measureCtx.font = `700 ${ANN.font}px Inter, system-ui, "Segoe UI", Roboto, Arial, sans-serif`;
  return measureCtx.measureText(text).width;
}

export function openImageEditor(step: Step, blob: Blob, number: number, start?: Tool): Promise<StepImageEdits | null> {
  if (start) tool = start;
  const dlg = $('imgDlg') as HTMLDialogElement;
  const img = $('imgRaw') as HTMLImageElement;
  const overlay = $('imgOverlay');
  const noMark = $('imgNoMark') as HTMLInputElement;
  const undoBtn = $('imgUndo') as HTMLButtonElement;
  const url = URL.createObjectURL(blob);
  let edits: StepImageEdits = structuredClone(step.edits ?? { hides: [] });
  edits.hides ??= [];
  edits.annots ??= [];
  const vw = step.vw || 1;
  $('imgTitle').textContent = t('img_title', { n: number });
  noMark.checked = !!edits.noMark;
  noMark.disabled = !step.box && !edits.mark;

  // Desfés: una còpia dels retocs abans de cada canvi
  let past: string[] = [];
  const remember = () => {
    past.push(JSON.stringify(edits));
    if (past.length > 60) past.shift();
    undoBtn.disabled = false;
  };
  const undo = () => {
    const prev = past.pop();
    if (!prev) return;
    edits = JSON.parse(prev) as StepImageEdits;
    noMark.checked = !!edits.noMark;
    undoBtn.disabled = !past.length;
    draw();
  };
  undoBtn.disabled = true;

  let k = 1; // px de pantalla per px CSS de la captura
  const toView = (r: Rect) => ({ left: r.x * k, top: r.y * k, width: r.w * k, height: r.h * k });
  const removeBtn = (x: number, y: number, onRemove: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ov-x';
    b.textContent = '×';
    b.title = t('img_remove');
    b.setAttribute('aria-label', t('img_remove'));
    Object.assign(b.style, { left: `${x * k}px`, top: `${y * k}px` });
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', () => {
      remember();
      onRemove();
      draw();
    });
    overlay.appendChild(b);
  };

  /** Capa SVG amb les indicacions, amb les mateixes formes que tindrà la imatge final. */
  const annotSvg = (list: Annotation[]): SVGSVGElement => {
    const vh = step.vh || img.naturalHeight || 1;
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'ov-annots');
    svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    const el = (tag: string, attrs: Record<string, string | number>, parent: Element = svg) => {
      const e = document.createElementNS(SVG, tag);
      for (const [a, v] of Object.entries(attrs)) e.setAttribute(a, String(v));
      parent.appendChild(e);
      return e;
    };
    const label = (x: number, y: number, text: string, solid: boolean) => {
      const h = ANN.font + ANN.pad * 2 - 2;
      el('rect', { x, y: y - h / 2, width: textW(text) + ANN.pad * 2, height: h, rx: 7, fill: solid ? 'currentColor' : '#fff', stroke: solid ? 'none' : 'currentColor', 'stroke-width': 2 });
      const tx = el('text', { x: x + ANN.pad, y: y + 0.5, 'dominant-baseline': 'middle', 'font-size': ANN.font, 'font-weight': 700, fill: solid ? '#fff' : '#111827' });
      tx.textContent = text;
    };
    for (const a of list) {
      if (a.kind === 'box') {
        el('rect', { x: a.x, y: a.y, width: a.w, height: a.h, rx: 6, fill: 'none', stroke: '#fff', 'stroke-opacity': 0.75, 'stroke-width': ANN.line * 2.2 });
        el('rect', { x: a.x, y: a.y, width: a.w, height: a.h, rx: 6, fill: 'none', stroke: 'currentColor', 'stroke-width': ANN.line });
      } else if (a.kind === 'arrow') {
        const ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
        const hl = ANN.head;
        const ex = a.x2 - Math.cos(ang) * hl * 0.6;
        const ey = a.y2 - Math.sin(ang) * hl * 0.6;
        const pts = [
          [a.x2, a.y2],
          [a.x2 - Math.cos(ang - 0.45) * hl, a.y2 - Math.sin(ang - 0.45) * hl],
          [a.x2 - Math.cos(ang + 0.45) * hl, a.y2 - Math.sin(ang + 0.45) * hl],
        ].map((p) => p.join(',')).join(' ');
        el('line', { x1: a.x1, y1: a.y1, x2: ex, y2: ey, stroke: '#fff', 'stroke-opacity': 0.75, 'stroke-width': ANN.arrow * 2.2, 'stroke-linecap': 'round' });
        el('polygon', { points: pts, fill: '#fff', 'fill-opacity': 0.75, stroke: '#fff', 'stroke-opacity': 0.75, 'stroke-width': ANN.arrow * 1.2, 'stroke-linejoin': 'round' });
        el('line', { x1: a.x1, y1: a.y1, x2: ex, y2: ey, stroke: 'currentColor', 'stroke-width': ANN.arrow, 'stroke-linecap': 'round' });
        el('polygon', { points: pts, fill: 'currentColor' });
      } else if (a.kind === 'num') {
        el('circle', { cx: a.x, cy: a.y, r: ANN.r + 2.5, fill: '#fff' });
        el('circle', { cx: a.x, cy: a.y, r: ANN.r, fill: 'currentColor' });
        const tx = el('text', { x: a.x, y: a.y + 0.5, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': ANN.font, 'font-weight': 800, fill: '#fff' });
        tx.textContent = String(a.n);
        if (a.text) label(a.x + ANN.r + 6, a.y, a.text, false);
      } else if (a.text) label(a.x, a.y, a.text, true);
    }
    return svg;
  };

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
      add('hide', h);
      removeBtn(h.x + h.w, h.y, () => edits.hides.splice(i, 1));
    });
    if (edits.crop) add('crop', edits.crop);
    const list = edits.annots ?? [];
    if (list.length) overlay.appendChild(annotSvg(list));
    list.forEach((a, i) => {
      // La × de cada indicació, fora de la forma: a la cua de la fletxa, a dalt a l'esquerra del número, al final de l'etiqueta
      const off = 12 / k;
      const [x, y] = a.kind === 'box' ? [a.x + a.w, a.y] : a.kind === 'arrow' ? [a.x1, a.y1] : a.kind === 'num' ? [a.x - ANN.r - off, a.y - ANN.r - off] : [a.x + textW(a.text) + ANN.pad * 2 + off, a.y - 12];
      removeBtn(x, y, () => edits.annots!.splice(i, 1));
    });
  };

  const setTool = (next: Tool) => {
    tool = next;
    document.querySelectorAll<HTMLButtonElement>('#imgTools button, #imgDraw button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === tool)));
    $('imgHint').textContent = t(HINTS[tool]);
    overlay.dataset.tool = tool;
  };

  /** Camp per escriure el text d'un número o d'una etiqueta, a sobre de la imatge. */
  const askText = (x: number, y: number, done: (text: string) => void) => {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'ov-input';
    input.maxLength = 60;
    input.placeholder = t(tool === 'num' ? 'img_numPh' : 'img_textPh');
    Object.assign(input.style, { left: `${x * k}px`, top: `${y * k}px` });
    input.addEventListener('pointerdown', (e) => e.stopPropagation());
    let closed = false;
    const close = (ok: boolean) => {
      if (closed) return;
      closed = true;
      const v = input.value.replace(/\s+/g, ' ').trim();
      input.remove();
      done(ok ? v : '');
    };
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') close(true);
      else if (e.key === 'Escape') {
        e.preventDefault();
        close(false);
      }
    });
    input.addEventListener('blur', () => close(true));
    overlay.appendChild(input);
    input.focus();
  };

  return new Promise((resolve) => {
    const ac = new AbortController();
    const opt = { signal: ac.signal };
    const finish = (result: StepImageEdits | null) => {
      ac.abort();
      URL.revokeObjectURL(url);
      dlg.close();
      if (result && !result.annots?.length) delete result.annots;
      resolve(result);
    };
    document.querySelectorAll<HTMLButtonElement>('#imgTools button, #imgDraw button').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool as Tool), opt));
    noMark.addEventListener('change', () => {
      remember();
      edits.noMark = noMark.checked;
      draw();
    }, opt);
    undoBtn.addEventListener('click', undo, opt);
    dlg.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        undo();
      }
    }, opt);
    $('imgReset').addEventListener('click', () => {
      remember();
      edits = { hides: [], annots: [] };
      noMark.checked = false;
      draw();
    }, opt);
    $('imgCancel').addEventListener('click', () => finish(null), opt);
    $('imgDone').addEventListener('click', () => finish(edits), opt);
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      if (overlay.querySelector('.ov-input')) return;
      finish(null);
    }, opt);
    window.addEventListener('resize', draw, opt);

    // Arrossegar per dibuixar un requadre o una fletxa; clicar per posar un número o un text
    overlay.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target instanceof HTMLInputElement) return;
      e.preventDefault();
      const box = overlay.getBoundingClientRect();
      const vh = step.vh || img.naturalHeight;
      const sx = (e.clientX - box.left) / k;
      const sy = (e.clientY - box.top) / k;
      if (tool === 'num' || tool === 'text') {
        const x = Math.round(sx);
        const y = Math.round(sy);
        if (tool === 'num') {
          remember();
          const n = Math.max(0, ...edits.annots!.map((a) => (a.kind === 'num' ? a.n : 0))) + 1;
          const a: Annotation = { kind: 'num', x, y, n };
          edits.annots!.push(a);
          draw();
          askText(x + ANN.r + 6, y - 14, (text) => {
            if (text) a.text = text;
            draw();
          });
        } else {
          askText(x, y - 14, (text) => {
            if (!text) return;
            remember();
            edits.annots!.push({ kind: 'text', x, y, text });
            draw();
          });
        }
        return;
      }
      overlay.setPointerCapture(e.pointerId);
      const ghost = document.createElement('div');
      ghost.className = `ov ${tool === 'crop' ? 'crop' : tool === 'hide' ? 'hide' : tool === 'box' ? 'box' : tool === 'arrow' ? 'arrow-ghost' : 'mark'}`;
      overlay.appendChild(ghost);
      let rect: Rect = { x: sx, y: sy, w: 0, h: 0 };
      let end = { x: sx, y: sy };
      const move = (ev: PointerEvent) => {
        const cx = Math.min(Math.max(0, (ev.clientX - box.left) / k), vw);
        const cy = Math.min(Math.max(0, (ev.clientY - box.top) / k), vh);
        end = { x: cx, y: cy };
        if (tool === 'arrow') {
          const len = Math.hypot(cx - sx, cy - sy) * k;
          const ang = Math.atan2(cy - sy, cx - sx);
          Object.assign(ghost.style, { left: `${sx * k}px`, top: `${sy * k}px`, width: `${len}px`, transform: `rotate(${ang}rad)` });
          return;
        }
        rect = { x: Math.min(sx, cx), y: Math.min(sy, cy), w: Math.abs(cx - sx), h: Math.abs(cy - sy) };
        const v = toView(rect);
        Object.assign(ghost.style, { left: `${v.left}px`, top: `${v.top}px`, width: `${v.width}px`, height: `${v.height}px` });
      };
      const up = () => {
        overlay.removeEventListener('pointermove', move);
        overlay.removeEventListener('pointerup', up);
        if (tool === 'arrow') {
          if (Math.hypot(end.x - sx, end.y - sy) >= 15) {
            remember();
            edits.annots!.push({ kind: 'arrow', x1: Math.round(sx), y1: Math.round(sy), x2: Math.round(end.x), y2: Math.round(end.y) });
          }
          draw();
          return;
        }
        const r = { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.w), h: Math.round(rect.h) };
        if (r.w >= 8 && r.h >= 8) {
          remember();
          if (tool === 'crop') edits.crop = r.w >= 40 && r.h >= 30 ? r : edits.crop;
          else if (tool === 'hide') edits.hides.push(r);
          else if (tool === 'box') edits.annots!.push({ kind: 'box', ...r });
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

    past = [];
    setTool(tool);
    img.onload = () => draw();
    img.src = url;
    dlg.showModal();
  });
}
