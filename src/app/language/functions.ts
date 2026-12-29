import { signal } from '@angular/core';
import { formatLocales, languagePaths, languages, siteAddress } from './constants';
import { CountedText, TextValues } from './models';
import { Language, TranslationKey, Translations } from './types';

interface Shown {
  readonly language: Language;
  readonly texts: ReadonlyMap<string, string | CountedText>;
  readonly plurals: Intl.PluralRules;
}

const shown = signal<Shown>({
  language: 'en',
  texts: new Map(),
  plurals: new Intl.PluralRules('en'),
});

export const showTranslations = (language: Language, translations: Translations): void =>
  shown.set({
    language,
    texts: new Map(
      Object.entries(translations).flatMap(([group, texts]) =>
        Object.entries<string | CountedText>(texts).map(
          ([name, text]) => [`${group}.${name}`, text] as const,
        ),
      ),
    ),
    plurals: new Intl.PluralRules(language),
  });

export const currentLanguage = (): Language => shown().language;

export const currentLocale = (): string => formatLocales[currentLanguage()];

const fillIn = (text: string, values: TextValues): string =>
  text.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ''));

export const translate = (key: TranslationKey, values?: TextValues): string => {
  const { texts, plurals } = shown();
  const text = texts.get(key) ?? key;
  if (typeof text === 'string') return values ? fillIn(text, values) : text;
  const count = Number(values?.['count']);
  const form = plurals.select(count) === 'one' ? text.one : text.other;
  return fillIn(form, { ...values, count: count.toLocaleString(currentLocale()) });
};

export const otherLanguages = (): readonly Language[] =>
  languages.filter((language) => language !== currentLanguage());

export const frontPagePath = (): string => languagePaths[currentLanguage()] || './';

export const pagePath = (page: string, language = currentLanguage()): string =>
  `${languagePaths[language]}${page}` || `./#${language}`;

export const picturePath = (picture: string): string => `pictures/${currentLanguage()}/${picture}`;

export const pageAddress = (page: string, language = currentLanguage()): string =>
  `${siteAddress}${languagePaths[language]}${page}`;

export const joinInWords = (parts: readonly string[]): string =>
  parts.length < 2
    ? (parts[0] ?? '')
    : translate('text.endOfList', { first: parts.slice(0, -1).join(', '), last: parts.at(-1) });
