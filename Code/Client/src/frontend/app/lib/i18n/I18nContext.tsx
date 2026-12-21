'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  formatLocaleCurrency,
  formatLocaleDate,
  formatLocaleNumber,
  getIntlLocale,
  normalizeLocale,
  translate,
} from './core';
import type { TranslationKey } from './dictionaries';
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  type Locale,
  type TranslationParams,
} from './types';

export interface I18nContextValue {
  locale: Locale;
  intlLocale: 'vi-VN' | 'en-US';
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: (key: TranslationKey | (string & {}), params?: TranslationParams) => string;
  tx: (viText: string, enText: string) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatCurrency: (value: number) => string;
  formatDate: (value: Date | string | number, options?: Intl.DateTimeFormatOptions) => string;
}

const LOCALE_CHANGE_EVENT = 'hbdt-locale-change';
const DEFAULT_DOCUMENT_TITLE: Record<Locale, string> = {
  vi: 'HBDT.DIGITAL - Nền Tảng Chuyển Đổi Số Hộ Kinh Doanh',
  en: 'HBDT.DIGITAL - Digital Transformation Platform for Household Businesses',
};
const I18nContext = createContext<I18nContextValue | null>(null);

let memoryLocale: Locale | null = null;

export function getStoredLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (raw !== null) return normalizeLocale(raw);
  } catch {
    // Fallback to in-memory locale if storage access is restricted.
  }
  return memoryLocale ?? DEFAULT_LOCALE;
}

function subscribeLocale(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === LOCALE_STORAGE_KEY) {
      memoryLocale = normalizeLocale(event.newValue);
      onStoreChange();
    }
  };
  const handleLocaleChange = () => onStoreChange();

  window.addEventListener('storage', handleStorage);
  window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleChange);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleChange);
  };
}

function getServerLocaleSnapshot(): Locale {
  return DEFAULT_LOCALE;
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore(
    subscribeLocale,
    getStoredLocale,
    getServerLocaleSnapshot,
  );

  useEffect(() => {
    document.documentElement.lang = locale;
    if (
      !document.title ||
      document.title === DEFAULT_DOCUMENT_TITLE.vi ||
      document.title === DEFAULT_DOCUMENT_TITLE.en
    ) {
      document.title = DEFAULT_DOCUMENT_TITLE[locale];
    }
  }, [locale]);

  const setLocale = useCallback((nextLocale: Locale) => {
    const normalized = normalizeLocale(nextLocale);
    memoryLocale = normalized;
    if (typeof document !== 'undefined') {
      document.documentElement.lang = normalized;
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, normalized);
      } catch {
        // Ignore storage write failures (e.g. private browsing restrictions).
      }
      window.dispatchEvent(new Event(LOCALE_CHANGE_EVENT));
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'vi' ? 'en' : 'vi');
  }, [locale, setLocale]);

  const value = useMemo<I18nContextValue>(() => {
    const intlLocale = getIntlLocale(locale);
    return {
      locale,
      intlLocale,
      setLocale,
      toggleLocale,
      t: (key, params) => translate(locale, key, params),
      tx: (viText, enText) => (locale === 'en' ? enText : viText),
      formatNumber: (num, options) => formatLocaleNumber(num, locale, options),
      formatCurrency: (num) => formatLocaleCurrency(num, locale),
      formatDate: (date, options) => formatLocaleDate(date, locale, options),
    };
  }, [locale, setLocale, toggleLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (ctx) return ctx;

  // Fallback for standalone component rendering outside I18nProvider.
  return {
    locale: DEFAULT_LOCALE,
    intlLocale: getIntlLocale(DEFAULT_LOCALE),
    setLocale: () => {},
    toggleLocale: () => {},
    t: (key, params) => translate(DEFAULT_LOCALE, key, params),
    tx: (viText) => viText,
    formatNumber: (num, options) => formatLocaleNumber(num, DEFAULT_LOCALE, options),
    formatCurrency: (num) => formatLocaleCurrency(num, DEFAULT_LOCALE),
    formatDate: (date, options) => formatLocaleDate(date, DEFAULT_LOCALE, options),
  };
}
