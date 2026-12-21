export type Locale = 'vi' | 'en';

export const DEFAULT_LOCALE: Locale = 'vi';

export const SUPPORTED_LOCALES: readonly Locale[] = ['vi', 'en'] as const;

export const LOCALE_STORAGE_KEY = 'hbdt-locale';

export type TranslationParams = Record<string, string | number>;

export type TranslationDictionary = Record<string, string>;
