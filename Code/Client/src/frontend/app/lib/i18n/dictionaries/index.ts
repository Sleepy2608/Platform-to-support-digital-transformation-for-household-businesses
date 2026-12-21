import type { Locale, TranslationDictionary } from '../types.ts';
import { commonEn, commonVi } from './common.ts';

export const viDictionary = {
  ...commonVi,
} as const;

export type TranslationKey = keyof typeof viDictionary;

export const enDictionary: Record<TranslationKey, string> = {
  ...commonEn,
};

export const dictionaries: Record<Locale, TranslationDictionary> = {
  vi: viDictionary,
  en: enDictionary,
};
