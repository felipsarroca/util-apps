// SPDX-License-Identifier: AGPL-3.0-or-later
import { buildDocx, buildMarkdownZip, buildHtml, buildClipboard, parseGuideFile, type Images } from '../src/core/export';
import { crc32 } from '../src/core/zip';
import { textWidth, toWinAnsi, wrap } from '../src/core/pdf';
import { buildPdf } from '../src/core/export';
import type { Guide } from '../src/shared/types';

// JPEG mínim (1 × 1 px) per a les proves
const JPEG = Uint8Array.from(atob('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='), (c) => c.charCodeAt(0));

function guide(): Guide {
  return {
    id: 'g1', title: 'Com crear una tasca a Classroom', intro: 'Guia per al professorat.', lang: 'ca', createdAt: 0, updatedAt: Date.UTC(2026, 11, 5),
    imageMode: 'zoom', showMark: true, color: '#7c3aed', author: 'Escola Ramon Pont',
    steps: Array.from({ length: 12 }, (_, i) => ({ id: `s${i}`, kind: 'click' as const, target: 'button' as const, label: `Botó ${i + 1}`, at: 0, ...(i === 2 ? { note: { kind: 'tip' as const, text: 'Es pot fer també amb el teclat.' } } : {}) })),
  };
}

function images(g: Guide): Images {
  return new Map(g.steps.map((s) => [s.id, { bytes: JPEG, w: 1600, h: 900 }]));
}

const text = async (b: Blob) => new TextDecoder('latin1').decode(new Uint8Array(await b.arrayBuffer()));

describe('exportació', () => {
  test('CRC-32', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
  test('WinAnsi i amplades', () => {
    expect(toWinAnsi('l·l ŀl «a» €')).toEqual([0x6c, 0xb7, 0x6c, 0x20, 0x6c, 0xb7, 0x6c, 0x20, 0xab, 0x61, 0xbb, 0x20, 0x80]);
    expect(textWidth('Fes clic', 12, true)).toBeGreaterThan(textWidth('Fes clic', 12));
    const lines = wrap('Fes clic al botó «Crea» i després tria Tasca al menú que apareix', 12, 120, true);
    expect(lines.length).toBeGreaterThan(2);
    for (const l of lines) expect(textWidth(l, 12, true)).toBeLessThanOrEqual(120);
  });
  test('PDF: diverses pàgines A4, text real i peus', async () => {
    const g = guide();
    const pdf = await text(buildPdf(g, images(g)));
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    const pages = Number(/\/Type \/Pages \/Kids \[[^\]]*\] \/Count (\d+)/.exec(pdf)![1]);
    expect(pages).toBeGreaterThanOrEqual(4);
    expect(pdf).toContain('/MediaBox [0 0 595.28 841.89]');
    expect(pdf).toContain('(Fes clic al bot\\363 \\253Bot\\363 1\\273.)');
    expect(pdf).toContain(`(P\\340gina 1 de ${pages})`);
    expect(pdf).toContain('Consell:');
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true);
  });
  test('Word: paquet .docx complet', async () => {
    const g = guide();
    const zip = await text(buildDocx(g, images(g)));
    for (const part of ['[Content_Types].xml', '_rels/.rels', 'word/document.xml', 'word/styles.xml', 'word/_rels/document.xml.rels', 'word/footer1.xml', 'word/media/pas-12.jpeg']) expect(zip).toContain(part);
  });
  test('HTML, Markdown i portapapers', async () => {
    const g = guide();
    const h = buildHtml(g, images(g));
    expect(h).toContain('<html lang="ca">');
    expect(h).toContain('Fes clic al botó «Botó 3».');
    expect(h.match(/<img /g)?.length).toBe(12);
    const md = await text(buildMarkdownZip(g, images(g)));
    expect(md).toContain('imatges/pas-01.jpg');
    const clip = buildClipboard(g, images(g));
    expect(clip.text.split('\n')[0]).toBe(g.title);
  });
  test('fitxer .pasapas', () => {
    expect(parseGuideFile('{"format":"altre"}')).toBeNull();
    expect(parseGuideFile('no és json')).toBeNull();
    const ok = parseGuideFile(JSON.stringify({ format: 'pas-a-pas', version: 1, guide: guide(), shots: {} }));
    expect(ok?.guide.steps.length).toBe(12);
  });
});
