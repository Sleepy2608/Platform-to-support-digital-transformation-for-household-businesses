import { dictionaries, type TranslationKey } from './dictionaries/index.ts';
import {
  DEFAULT_LOCALE,
  type Locale,
  type TranslationParams,
} from './types.ts';

export function normalizeLocale(value: unknown): Locale {
  if (typeof value !== 'string') return DEFAULT_LOCALE;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'en' || normalized.startsWith('en-')) return 'en';
  if (normalized === 'vi' || normalized.startsWith('vi-')) return 'vi';
  return DEFAULT_LOCALE;
}

export function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, paramKey: string) => {
    const replacement = params[paramKey];
    return replacement !== undefined ? String(replacement) : match;
  });
}

export function translate(
  locale: Locale,
  key: TranslationKey | (string & {}),
  params?: TranslationParams,
): string {
  const activeDict = dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
  const fallbackDict = dictionaries[DEFAULT_LOCALE];
  const raw = activeDict[key] ?? fallbackDict[key] ?? key;
  return interpolate(raw, params);
}

export function getIntlLocale(locale: Locale): 'vi-VN' | 'en-US' {
  return locale === 'en' ? 'en-US' : 'vi-VN';
}

export function formatLocaleNumber(
  value: number,
  locale: Locale,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(getIntlLocale(locale), options).format(value);
}

export function formatLocaleCurrency(value: number, locale: Locale): string {
  const safe = Number.isFinite(value) ? value : 0;
  const formatted = new Intl.NumberFormat(getIntlLocale(locale), {
    maximumFractionDigits: 0,
  }).format(safe);
  return locale === 'en' ? `${formatted}đ` : `${formatted} ₫`;
}

export function formatLocaleDate(
  value: Date | string | number,
  locale: Locale,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(getIntlLocale(locale), options).format(date);
}

export function getTranslationParityReport(): {
  missingInEn: string[];
  missingInVi: string[];
  emptyInEn: string[];
  emptyInVi: string[];
} {
  const viKeys = Object.keys(dictionaries.vi);
  const enKeys = Object.keys(dictionaries.en);
  const viSet = new Set(viKeys);
  const enSet = new Set(enKeys);

  return {
    missingInEn: viKeys.filter((k) => !enSet.has(k)),
    missingInVi: enKeys.filter((k) => !viSet.has(k)),
    emptyInEn: enKeys.filter((k) => dictionaries.en[k].trim().length === 0),
    emptyInVi: viKeys.filter((k) => dictionaries.vi[k].trim().length === 0),
  };
}
