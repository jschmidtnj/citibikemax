import { createEffect, createSignal } from 'solid-js';
import { en, type Dictionary, type TranslationKey } from './locales/en';
import { p0Locales } from './locales/p0';
import { p1Locales } from './locales/p1';

export type Locale =
  | 'en'
  | 'es'
  | 'fr'
  | 'de'
  | 'it'
  | 'pt-BR'
  | 'ja'
  | 'ko'
  | 'zh-CN'
  | 'zh-TW'
  | 'ar'
  | 'hi'
  | 'ru'
  | 'nl'
  | 'pl'
  | 'tr'
  | 'vi'
  | 'th'
  | 'id';

export interface LocaleOption {
  code: Locale;
  label: string;
  tier: 'P0' | 'P1';
  rtl?: boolean;
}

export const LOCALE_OPTIONS: LocaleOption[] = [
  // Google P0
  { code: 'en', label: 'English', tier: 'P0' },
  { code: 'es', label: 'Español', tier: 'P0' },
  { code: 'fr', label: 'Français', tier: 'P0' },
  { code: 'de', label: 'Deutsch', tier: 'P0' },
  { code: 'it', label: 'Italiano', tier: 'P0' },
  { code: 'pt-BR', label: 'Português (BR)', tier: 'P0' },
  { code: 'ja', label: '日本語', tier: 'P0' },
  { code: 'ko', label: '한국어', tier: 'P0' },
  { code: 'zh-CN', label: '简体中文', tier: 'P0' },
  // Google P1
  { code: 'zh-TW', label: '繁體中文', tier: 'P1' },
  { code: 'ar', label: 'العربية', tier: 'P1', rtl: true },
  { code: 'hi', label: 'हिन्दी', tier: 'P1' },
  { code: 'ru', label: 'Русский', tier: 'P1' },
  { code: 'nl', label: 'Nederlands', tier: 'P1' },
  { code: 'pl', label: 'Polski', tier: 'P1' },
  { code: 'tr', label: 'Türkçe', tier: 'P1' },
  { code: 'vi', label: 'Tiếng Việt', tier: 'P1' },
  { code: 'th', label: 'ไทย', tier: 'P1' },
  { code: 'id', label: 'Bahasa Indonesia', tier: 'P1' },
];

export const DICTIONARIES: Record<Locale, Dictionary> = {
  en,
  ...p0Locales,
  ...p1Locales,
};

const STORAGE_KEY = 'angelroute_locale_v1';

export function resolveLocale(raw?: string | null): Locale {
  if (!raw) return 'en';
  const norm = raw.trim().replace('_', '-');
  if (norm in DICTIONARIES) return norm as Locale;

  const lower = norm.toLowerCase();
  if (lower.startsWith('zh')) {
    if (lower.includes('tw') || lower.includes('hk') || lower.includes('mo') || lower.includes('hant')) {
      return 'zh-TW';
    }
    return 'zh-CN';
  }
  if (lower.startsWith('pt')) return 'pt-BR';

  const base = lower.split('-')[0];
  if (base in DICTIONARIES) return base as Locale;
  return 'en';
}

export function isRtlLocale(code: Locale): boolean {
  return LOCALE_OPTIONS.find((o) => o.code === code)?.rtl === true;
}

function getInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return resolveLocale(saved);
  } catch {
    // ignore
  }
  if (typeof navigator !== 'undefined') {
    return resolveLocale(navigator.language);
  }
  return 'en';
}

const [localeSignal, setLocaleSignal] = createSignal<Locale>(getInitialLocale());

export const locale = localeSignal;

export function setLocale(next: Locale): void {
  setLocaleSignal(next);
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // ignore
  }
}

export function syncDocumentLocale(): void {
  createEffect(() => {
    const code = localeSignal();
    if (typeof document !== 'undefined') {
      document.documentElement.lang = code;
      document.documentElement.dir = isRtlLocale(code) ? 'rtl' : 'ltr';
    }
  });
}

export function t(
  key: TranslationKey,
  vars?: Record<string, string | number>
): string {
  const dict = DICTIONARIES[localeSignal()] ?? en;
  let str = dict[key] ?? en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{{${k}}}`, String(v));
    }
  }
  return str;
}
