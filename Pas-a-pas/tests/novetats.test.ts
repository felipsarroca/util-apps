// SPDX-License-Identifier: AGPL-3.0-or-later
import { buildClipboard, buildDocx, buildHtml, buildMarkdownZip, buildPdf, type Images } from '../src/core/export';
import { moreOf } from '../src/core/describe';
import { personalSpans } from '../src/core/personal';
import { annotBounds, regionFor } from '../src/core/render';
import type { Guide, Step } from '../src/shared/types';

const JPEG = Uint8Array.from(atob('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='), (c) => c.charCodeAt(0));
const click = (i: number, more?: string[]): Step => ({ id: `s${i}`, kind: 'click', target: 'button', label: `Botó ${i}`, at: 0, vw: 1280, vh: 720, box: { x: 600, y: 300, w: 80, h: 30 }, point: { x: 640, y: 315 }, ...(more ? { more } : {}) });
const guide = (steps: Step[]): Guide => ({ id: 'g', title: 'Guia', intro: '', lang: 'ca', createdAt: 0, updatedAt: 0, imageMode: 'zoom', showMark: true, color: '#7c3aed', author: '', steps });
const images = (g: Guide): Images => new Map(g.steps.map((s) => [s.id, { bytes: JPEG, w: 1600, h: 900 }]));
const latin = async (b: Blob) => new TextDecoder('latin1').decode(new Uint8Array(await b.arrayBuffer()));
const found = (t: string) => personalSpans(t).map(([a, b]) => t.slice(a, b));

describe('dades personals a les captures', () => {
  test('troba correus, telèfons, DNI, NIE, IBAN i targetes', () => {
    expect(found('Escriu a anna.puig@escola.cat o truca al 612 345 678.')).toEqual(['anna.puig@escola.cat', '612 345 678']);
    expect(found('Tel. +34 934567890')).toEqual(['+34 934567890']);
    expect(found('DNI 12345678Z, NIE X1234567L')).toEqual(['12345678Z', 'X1234567L']);
    expect(found('IBAN ES91 2100 0418 4502 0005 1332')).toEqual(['ES91 2100 0418 4502 0005 1332']);
    expect(found('Targeta 4111 1111 1111 1111')).toEqual(['4111 1111 1111 1111']);
  });
  test('no confon dates, preus ni números qualssevol', () => {
    expect(found('6-12-2026 · 1.234,56 € · pàgina 12 de 40 · 2026 alumnes · 1234 5678 9012 3456')).toEqual([]);
    expect(found('Codi 123456789')).toEqual([]);
  });
});

describe('diverses instruccions en un pas', () => {
  const g = guide([click(1, ['Escriu el títol', '  ', 'Tria la data']), click(2)]);
  test('les línies buides no compten', () => {
    expect(moreOf(g.steps[0])).toEqual(['Escriu el títol', 'Tria la data']);
    expect(moreOf(g.steps[1])).toEqual([]);
  });
  test('surten a tots els formats', async () => {
    expect(buildHtml(g, images(g))).toContain('<ul class="more"><li>Escriu el títol</li><li>Tria la data</li></ul>');
    const clip = buildClipboard(g, images(g));
    expect(clip.html).toContain('<li>Tria la data</li>');
    expect(clip.text).toContain('   - Escriu el títol');
    expect(await latin(buildMarkdownZip(g, images(g)))).toContain('- Tria la data');
    expect(await latin(buildDocx(g, images(g)))).toContain('Escriu el títol'.replace('í', 'Ã­'));
    expect(await latin(buildPdf(g, images(g)))).toContain('(Tria la data)');
  });
});

describe('indicacions a la imatge', () => {
  test('la imatge ampliada inclou totes les indicacions', () => {
    const step: Step = { ...click(1), edits: { hides: [], annots: [{ kind: 'box', x: 100, y: 80, w: 200, h: 40 }, { kind: 'num', x: 900, y: 500, n: 2, text: 'El correu' }] } };
    const b = annotBounds(step.edits!.annots)!;
    expect(b.x).toBeLessThanOrEqual(100);
    expect(b.x + b.w).toBeGreaterThan(916);
    const reg = regionFor(step, 'zoom');
    expect(reg.x).toBeLessThanOrEqual(100);
    expect(reg.x + reg.w).toBeGreaterThanOrEqual(916);
    expect(regionFor(click(1), 'zoom').w).toBeLessThan(1280);
  });
});

describe('PDF', () => {
  test('la menció va al peu de l’últim full', async () => {
    const g = guide(Array.from({ length: 5 }, (_, i) => click(i + 1)));
    const pdf = await latin(buildPdf(g, images(g)));
    expect(pdf).toContain("(Guia creada amb l'extensi\\363 Pas a pas) Tj");
    expect(pdf).toContain('/URI (https://ja.cat/pas-a-pas)');
  });
});
