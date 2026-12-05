// SPDX-License-Identifier: AGPL-3.0-or-later
import { PdfWriter, helveticaWidth, toWinAnsi } from '../src/core/pdf';

describe('toWinAnsi', () => {
  test('codifica els accents catalans i la ela geminada', () => {
    expect(toWinAnsi('àéíòóúç·ŀ')).toEqual([0xe0, 0xe9, 0xed, 0xf2, 0xf3, 0xfa, 0xe7, 0xb7, 0x6c, 0xb7]);
  });
  test('converteix cometes i guions tipogràfics', () => {
    expect(toWinAnsi('’—€')).toEqual([0x92, 0x97, 0x80]);
  });
});

describe('helveticaWidth', () => {
  test('és proporcional a la mida', () => {
    const b = toWinAnsi('Captura');
    expect(helveticaWidth(b, 20)).toBeCloseTo(helveticaWidth(b, 10) * 2);
  });
});

describe('PdfWriter', () => {
  async function build(): Promise<string> {
    const pdf = new PdfWriter('Prova · àèò');
    const rgb = new Uint8Array(4 * 4 * 3).fill(200);
    const zipped = await new Response(new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer();
    const img = { kind: 'flate' as const, data: new Uint8Array(zipped), pxW: 4, pxH: 4 };
    for (let i = 0; i < 2; i++) {
      pdf.addPage({
        width: 595.28,
        height: 841.89,
        image: { img, x: 20, y: 20, w: 555, h: 800 },
        texts: [{ x: 30, y: 30, w: 80, h: 12, text: 'Revolució' }],
        labels: [{ x: 20, y: 830, size: 8, text: `${i + 1} / 2`, align: 'right' }],
        links: [{ x: 30, y: 60, w: 50, h: 12, url: 'https://ca.wikipedia.org/' }],
      });
    }
    return new TextDecoder('latin1').decode(await pdf.finish().arrayBuffer());
  }

  test('estructura vàlida: capçalera, pàgines, xref i startxref correctes', async () => {
    const s = await build();
    expect(s.startsWith('%PDF-1.')).toBe(true);
    expect(s.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(s).toMatch(/\/Type\s*\/Pages[^>]*\/Count 2/);
    const startxref = Number(/startxref\s+(\d+)/.exec(s)![1]);
    expect(s.slice(startxref, startxref + 4)).toBe('xref');
    // Cada entrada de la taula xref apunta a l'inici del seu objecte
    const table = s.slice(startxref).split('\n');
    const [, count] = table[1].split(' ').map(Number);
    for (let id = 1; id < count; id++) {
      const off = Number(table[2 + id].slice(0, 10));
      expect(s.slice(off, off + `${id} 0 obj`.length)).toBe(`${id} 0 obj`);
    }
  });

  test('inclou el text invisible, els enllaços i el títol', async () => {
    const s = await build();
    expect(s).toContain('3 Tr');
    expect(s).toContain('/URI (https://ca.wikipedia.org/)');
    expect(s).toMatch(/\/Title\s*<FEFF/i);
  });
});
