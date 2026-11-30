// SPDX-License-Identifier: AGPL-3.0-or-later
import { afterAll, describe, expect, it } from 'vitest';
import { ca } from '../src/i18n/messages/ca';
import { es } from '../src/i18n/messages/es';
import { en } from '../src/i18n/messages/en';
import { it as itMsgs } from '../src/i18n/messages/it';
import { eu } from '../src/i18n/messages/eu';
import { gl } from '../src/i18n/messages/gl';
import { pt } from '../src/i18n/messages/pt';
import { fr } from '../src/i18n/messages/fr';
import { resolveLang, setLang, t, tn } from '../src/i18n';
import { parseLooseDate, findDueDateInText } from '../src/core/dates';

const DICTS = { es, en, it: itMsgs, eu, gl, pt, fr };
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
const boldMarks = (s: string) => (s.match(/\*\*/g) ?? []).length;

describe('Traduccions', () => {
  afterAll(() => {
    setLang('ca');
  });

  for (const [code, dict] of Object.entries(DICTS)) {
    it(`${code}: mateixes claus, variables i negretes que el català, sense textos buits`, () => {
      expect(Object.keys(dict).sort()).toEqual(Object.keys(ca).sort());
      for (const key of Object.keys(ca) as Array<keyof typeof ca>) {
        expect(dict[key].trim().length, `${code}.${key}`).toBeGreaterThan(0);
        expect(placeholders(dict[key]), `${code}.${key}`).toBe(placeholders(ca[key]));
        expect(boldMarks(dict[key]), `${code}.${key}`).toBe(boldMarks(ca[key]));
      }
    });
  }

  it('tria l’idioma desat o, si és automàtic, un de compatible', () => {
    expect(resolveLang('eu')).toBe('eu');
    expect(resolveLang('xx')).not.toBe('xx');
  });

  it('aplica singular i plural', () => {
    setLang('ca');
    expect(tn('sessions', 1)).toBe('1 sessió');
    expect(tn('sessions', 3)).toBe('3 sessions');
    setLang('fr');
    expect(tn('days', 0)).toBe('0 jour');
    setLang('en');
    expect(t('sig_last_day', { p: 80 })).toBe('80 % on the last day');
  });
});

describe('Dates de Classroom en més idiomes', () => {
  const now = new Date('2026-11-20T10:00:00');
  const day = (ts: number | null) => (ts ? new Date(ts) : null);

  it('reconeix mesos en francès, italià, portuguès, gallec i euskera', () => {
    expect(day(parseLooseDate('28 déc., 23:59', now))?.getMonth()).toBe(11);
    expect(day(parseLooseDate('28 dic 2026', now))?.getMonth()).toBe(11);
    expect(day(parseLooseDate('3 dez. 2026', now))?.getMonth()).toBe(11);
    expect(day(parseLooseDate('15 de xuñ.', now))?.getMonth()).toBe(5);
    expect(day(parseLooseDate('azaroaren 28', now))?.getDate()).toBe(28);
    expect(day(parseLooseDate('azaroaren 28', now))?.getMonth()).toBe(10);
  });

  it('troba la data després de les paraules clau', () => {
    expect(day(findDueDateInText('Date limite : 28 nov., 23:59', now))?.getDate()).toBe(28);
    expect(day(findDueDateInText('Scadenza: domani, 9:00', now))?.getDate()).toBe(21);
  });
});
