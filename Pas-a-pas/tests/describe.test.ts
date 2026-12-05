// SPDX-License-Identifier: AGPL-3.0-or-later
import { autoText, shorten, stepText } from '../src/core/describe';
import { BAR_TEXT } from '../src/content/uiText';
import { LANG_CODES } from '../src/i18n/lang';
import type { Step } from '../src/shared/types';

const base = { id: 'x', at: 0 } as const;
const cases: Step[] = [
  { ...base, kind: 'open', pageTitle: 'Google Classroom' },
  { ...base, kind: 'click', target: 'button', label: 'Crea' },
  { ...base, kind: 'click', target: 'link', label: 'Treball de classe' },
  { ...base, kind: 'click', target: 'tab', label: 'Persones' },
  { ...base, kind: 'click', target: 'menu', label: 'Tasca' },
  { ...base, kind: 'click', target: 'field', label: 'Títol' },
  { ...base, kind: 'click', target: 'other', label: 'Dimarts' },
  { ...base, kind: 'type', target: 'field', label: 'Títol' },
  { ...base, kind: 'type', target: 'field', label: 'Títol', value: 'Revolució Industrial' },
  { ...base, kind: 'select', target: 'list', label: 'Grup', value: '3r A' },
  { ...base, kind: 'check', target: 'checkbox', label: 'Avisa l’alumnat' },
  { ...base, kind: 'uncheck', target: 'checkbox', label: 'Avisa l’alumnat' },
  { ...base, kind: 'check', target: 'radio', label: 'Totes les classes' },
  { ...base, kind: 'key', key: 'Enter' },
  { ...base, kind: 'switch', url: 'https://www.example.com/a' },
];

describe('instruccions automàtiques', () => {
  for (const lang of LANG_CODES) {
    test(`${lang}: cada tipus de pas té instrucció i manté el nom de l'element`, () => {
      for (const s of cases) {
        const txt = autoText(s, lang);
        expect(txt.length, `${lang} ${s.kind}/${s.target}`).toBeGreaterThan(5);
        expect(txt).not.toMatch(/\{\w+\}/);
        if (s.label) expect(txt, `${lang} ${s.kind}`).toContain(s.label);
        if (s.value) expect(txt).toContain(s.value);
      }
    });
  }
  test('sense nom: indicació genèrica', () => {
    expect(autoText({ ...base, kind: 'click', target: 'button' }, 'ca')).toBe("Fes clic on s'indica a la imatge.");
  });
  test('català', () => {
    expect(autoText(cases[1], 'ca')).toBe('Fes clic al botó «Crea».');
    expect(autoText(cases[8], 'ca')).toBe('Escriu «Revolució Industrial» al camp «Títol».');
    expect(autoText(cases[13], 'ca')).toBe('Prem la tecla Retorn.');
    expect(autoText(cases[14], 'ca')).toBe('Passa a la pestanya «example.com».');
  });
  test('el text escrit a mà té prioritat i el buit torna a l’automàtic', () => {
    expect(stepText({ ...cases[1], text: 'Prem el botó blau' }, 'ca')).toBe('Prem el botó blau');
    expect(stepText({ ...cases[1], text: '  ' }, 'es')).toBe('Haz clic en el botón «Crea».');
  });
  test('escurça sense tallar paraules', () => {
    expect(shorten('a'.repeat(10))).toBe('aaaaaaaaaa');
    const s = shorten('Aquest és un text molt llarg que no hauria de cabre sencer dins del límit de seixanta caràcters');
    expect(s.length).toBeLessThanOrEqual(61);
    expect(s.endsWith('…')).toBe(true);
  });
  test('barra d’enregistrament: tots els idiomes', () => {
    for (const lang of LANG_CODES) expect(Object.keys(BAR_TEXT[lang]).sort()).toEqual(Object.keys(BAR_TEXT.ca).sort());
  });
});
