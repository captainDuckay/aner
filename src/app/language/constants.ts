import { Language, Translations } from './types';

export const loadTranslations: Readonly<
  Record<Language, () => Promise<{ readonly default: Translations }>>
> = {
  en: () => import('../../translations/en.json'),
  da: () => import('../../translations/da.json'),
};

export const languageNames: Readonly<Record<Language, string>> = { en: 'English', da: 'Dansk' };
export const languages = Object.keys(languageNames) as readonly Language[];
export const formatLocales: Readonly<Record<Language, string>> = { en: 'en-GB', da: 'da-DK' };

export const siteAddress = 'https://aner.app/';
