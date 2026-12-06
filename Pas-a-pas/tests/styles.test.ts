// SPDX-License-Identifier: AGPL-3.0-or-later
import { buildHtml, buildDocx, buildMarkdownZip, buildPdf, type Images } from '../src/core/export';
import { markPoint, numbering, stepCount, tocOf } from '../src/core/guideStyle';
import { svgShapes, IDENTITY, translate, scale, compose } from '../src/core/svgpath';
import { iconPaths } from '../src/shared/icons';
import type { Guide, GuideStyle, Step } from '../src/shared/types';

const JPEG = Uint8Array.from(atob('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='), (c) => c.charCodeAt(0));

const click = (i: number): Step => ({ id: `s${i}`, kind: 'click', target: 'button', label: `Botó ${i}`, at: 0, vw: 1280, vh: 720, box: { x: 600, y: 300, w: 80, h: 30 }, point: { x: 640, y: 315 } });
const section = (id: string, text: string): Step => ({ id, kind: 'section', text, at: 0 });

function guide(style: GuideStyle, steps: Step[]): Guide {
  return { id: 'g', title: 'Guia de prova', intro: 'Introducció.', lang: 'ca', createdAt: 0, updatedAt: Date.UTC(2026, 11, 6), imageMode: 'zoom', showMark: true, color: '#7c3aed', author: '', style, steps };
}

const images = (g: Guide): Images => new Map(g.steps.filter((s) => s.kind !== 'section').map((s) => [s.id, { bytes: JPEG, w: 1600, h: 900 }]));
const latin = async (b: Blob) => new TextDecoder('latin1').decode(new Uint8Array(await b.arrayBuffer()));

const withSections = () => [section('a', 'Prepara la tasca'), click(1), click(2), click(3), section('b', 'Publica-la'), click(4), click(5), { ...click(6), kind: 'scroll' as const, value: 'down' }, { ...click(7), kind: 'hover' as const }];

describe('apartats, índex i estils', () => {
  test('els apartats no compten com a passos', () => {
    const g = guide('modern', withSections());
    expect(stepCount(g)).toBe(7);
    const n = numbering(g);
    expect(n.get('s1')).toBe(1);
    expect(n.get('s4')).toBe(4);
    expect(n.has('a')).toBe(false);
  });
  test('índex: apartats amb els seus passos, o passos si no n’hi ha', () => {
    const g = guide('modern', withSections());
    const toc = tocOf(g, (s) => s.label ?? '');
    expect(toc.map((e) => [e.text, e.range])).toEqual([['Prepara la tasca', [1, 3]], ['Publica-la', [4, 7]]]);
    expect(tocOf(guide('modern', [click(1), click(2)]), () => '')).toEqual([]);
    expect(tocOf(guide('modern', Array.from({ length: 8 }, (_, i) => click(i))), () => 'x')).toHaveLength(8);
  });
  test('punt del clic dins de la imatge apropada', () => {
    const p = markPoint(click(1), 'zoom')!;
    expect(p.x).toBeGreaterThan(40);
    expect(p.x).toBeLessThan(60);
    expect(markPoint({ ...click(1), kind: 'open' }, 'zoom')).toBeNull();
    expect(markPoint({ ...click(1), edits: { hides: [], noMark: true } }, 'full')).toBeNull();
  });
  test('icones i petjades convertides a camins de PDF', () => {
    for (const name of ['pointer', 'keyboard', 'globe', 'list', 'checkbox', 'tabs', 'camera', 'scroll', 'hover', 'text', 'toc', 'lock', 'flag']) {
      const shapes = svgShapes(iconPaths(name), compose(translate(10, 10), scale(0.5)), { fill: false, stroke: true });
      expect(shapes.length, name).toBeGreaterThan(0);
      for (const s of shapes) expect(s.d, name).not.toMatch(/NaN|Infinity|undefined/);
    }
    const arc = svgShapes('<path d="M4 8a4 4 0 0 1 8 0"/>', IDENTITY, { fill: false, stroke: true })[0].d;
    expect(arc).toMatch(/^4 8 m .* c$/);
    expect(arc.endsWith('12 8 c')).toBe(true);
  });
  for (const style of ['modern', 'sober', 'kids'] as GuideStyle[]) {
    test(`PDF ${style}: índex amb enllaços interns i marcadors`, async () => {
      const g = guide(style, withSections());
      const pdf = await latin(buildPdf(g, images(g)));
      expect(pdf).not.toMatch(/NaN|Infinity|undefined/);
      expect(pdf).toContain('/Outlines');
      expect(pdf).toMatch(/\/Subtype \/Link \/Rect \[[^\]]+\] \/Border \[0 0 0\] \/Dest \[\d+ 0 R \/XYZ/);
      expect(pdf).toContain('(Prepara la tasca)');
      expect(pdf).toContain('(\\315NDEX)');
    });
    test(`web ${style}: índex, apartats, ones i estil`, () => {
      const g = guide(style, withSections());
      const h = buildHtml(g, images(g));
      expect(h).toContain(`<body class="st-${style}">`);
      expect(h).toContain('<a href="#apartat-2"><b>4–7</b><span>Publica-la</span></a>');
      expect(h).toContain('<li class="step" id="pas-7"');
      expect(h.match(/class="ping"/g)?.length).toBe(5);
    });
  }
  test('Word i Markdown amb apartats', async () => {
    const g = guide('sober', withSections());
    expect(await latin(buildDocx(g, images(g)))).toContain('Heading1');
    const md = await latin(buildMarkdownZip(g, images(g)));
    expect(md).toContain('## Publica-la');
    expect(md).toContain('### 4. ');
  });
  test('dues columnes: passos en files de dos al PDF, la web i el Word', async () => {
    const one = guide('modern', withSections());
    const two: Guide = { ...one, columns: 2 };
    const pages = async (g: Guide) => Number((await latin(buildPdf(g, images(g)))).match(/\/Type \/Pages \/Kids \[[^\]]*\] \/Count (\d+)/)![1]);
    expect(await pages(two)).toBeLessThan(await pages(one));
    const html = buildHtml(two, images(two));
    expect(html).toContain('class="st-modern cols-2"');
    expect(buildHtml(one, images(one))).not.toContain('cols-2"');
    const docx = await latin(buildDocx(two, images(two)));
    expect((docx.match(/<w:tbl>/g) ?? []).length).toBe(2);
    expect((docx.match(/<w:tr>/g) ?? []).length).toBe(4);
  });
  test('menció final amb l’enllaç a Pas a pas a tots els documents', async () => {
    for (const st of ['modern', 'sober', 'kids'] as GuideStyle[]) {
      const g = guide(st, withSections());
      expect(buildHtml(g, images(g))).toContain('Guia creada amb l&#39;extensió Pas a pas');
      expect(buildHtml(g, images(g))).toContain('href="https://ja.cat/pas-a-pas"');
      const pdf = await latin(buildPdf(g, images(g)));
      expect(pdf).toContain('/URI (https://ja.cat/pas-a-pas)');
      const docx = await latin(buildDocx(g, images(g)));
      expect(docx).toContain('Target="https://ja.cat/pas-a-pas" TargetMode="External"');
      expect(await latin(buildMarkdownZip(g, images(g)))).toContain('[ja.cat/pas-a-pas](https://ja.cat/pas-a-pas)');
    }
  });
});
