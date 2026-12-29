import type english from '../../translations/en.json';

export type Language = 'en' | 'da';

export type Translations = typeof english;

export type TranslationKey = {
  [Group in keyof Translations]: `${Group}.${Extract<keyof Translations[Group], string>}`;
}[keyof Translations];
