// SPDX-License-Identifier: AGPL-3.0-or-later
import { afterEach, describe, expect, it, vi } from 'vitest';
import { longDate } from '../src/i18n/lang';

const d = new Date(2026, 11, 6, 9, 5);

describe('data llarga', () => {
  afterEach(() => vi.restoreAllMocks());

  it('fa servir Intl quan el navegador té les dades de l’idioma', () => {
    expect(longDate(d, 'ca')).toBe(new Intl.DateTimeFormat('ca-ES', { dateStyle: 'long' }).format(d));
  });

  it('compon a mà les dates en euskera i gallec si el navegador no en té les dades', () => {
    vi.spyOn(Intl.DateTimeFormat, 'supportedLocalesOf').mockReturnValue([]);
    expect(longDate(d, 'eu')).toBe('2026(e)ko abenduaren 6(a)');
    expect(longDate(d, 'gl')).toBe('6 de decembro de 2026');
    expect(longDate(d, 'gl', true)).toBe('6 de decembro de 2026, 09:05');
  });
});
