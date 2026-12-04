import { afterEach, describe, expect, it } from 'vitest';
import {
  DICTIONARIES,
  isRtlLocale,
  LOCALE_OPTIONS,
  resolveLocale,
  setLocale,
  t,
} from '../i18n';
import { en } from '../locales/en';

afterEach(() => {
  setLocale('en');
});

describe('i18n (P0 & P1 languages)', () => {
  it('supports all 19 Google P0 & P1 locales with 100% key parity', () => {
    const enKeys = Object.keys(en).sort();
    expect(LOCALE_OPTIONS.length).toBe(19);

    for (const opt of LOCALE_OPTIONS) {
      const dict = DICTIONARIES[opt.code];
      expect(dict, `Missing dictionary for ${opt.code}`).toBeDefined();
      expect(Object.keys(dict).sort()).toEqual(enKeys);
      for (const k of enKeys) {
        expect(dict[k as keyof typeof en].trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('resolves browser navigator.language strings accurately', () => {
    expect(resolveLocale('en-US')).toBe('en');
    expect(resolveLocale('es-MX')).toBe('es');
    expect(resolveLocale('pt')).toBe('pt-BR');
    expect(resolveLocale('zh-Hant-HK')).toBe('zh-TW');
    expect(resolveLocale('zh-CN')).toBe('zh-CN');
    expect(resolveLocale('ja-JP')).toBe('ja');
    expect(resolveLocale('ar-EG')).toBe('ar');
    expect(resolveLocale('xx-UNKNOWN')).toBe('en');
  });

  it('marks Arabic as RTL and others as LTR', () => {
    expect(isRtlLocale('ar')).toBe(true);
    expect(isRtlLocale('en')).toBe(false);
    expect(isRtlLocale('ja')).toBe(false);
  });

  it('translates and interpolates template variables reactively', () => {
    setLocale('es');
    expect(t('stationsCount', { count: 2476 })).toBe('2476 estaciones');

    setLocale('ja');
    expect(t('pickupPts', { pts: 4 })).toBe('貸出 +4 pt');
  });
});
