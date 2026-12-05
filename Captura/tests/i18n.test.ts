// SPDX-License-Identifier: AGPL-3.0-or-later
import { ca } from '../src/i18n/messages/ca';
import { es } from '../src/i18n/messages/es';
import { eu } from '../src/i18n/messages/eu';
import { gl } from '../src/i18n/messages/gl';
import { en } from '../src/i18n/messages/en';
import { fr } from '../src/i18n/messages/fr';
import { it } from '../src/i18n/messages/it';
import { pt } from '../src/i18n/messages/pt';

const all = { es, eu, gl, en, fr, it, pt };
const keys = Object.keys(ca).sort();
const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

describe('idiomes', () => {
  for (const [code, dict] of Object.entries(all)) {
    test(`${code}: mateixes claus que el català`, () => {
      expect(Object.keys(dict).sort()).toEqual(keys);
    });
    test(`${code}: mateixos paràmetres i cap text buit`, () => {
      for (const k of keys) {
        const v = (dict as Record<string, string>)[k];
        expect(v.trim().length, `${code}.${k}`).toBeGreaterThan(0);
        expect(params(v), `${code}.${k}`).toBe(params((ca as Record<string, string>)[k]));
      }
    });
  }
});
