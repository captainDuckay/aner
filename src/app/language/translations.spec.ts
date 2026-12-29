import { afterEach, describe, expect, it } from 'vite-plus/test';
import danish from '../../translations/da.json';
import english from '../../translations/en.json';
import { showTranslations, translate } from './functions';
import { CountedText } from './models';

const listTexts = (translations: object): ReadonlyMap<string, string> =>
  new Map(
    Object.entries(translations).flatMap(([group, texts]) =>
      Object.entries<string | CountedText>(texts).flatMap(([name, text]) =>
        typeof text === 'string'
          ? [[`${group}.${name}`, text] as const]
          : [
              [`${group}.${name}.one`, text.one] as const,
              [`${group}.${name}.other`, text.other] as const,
            ],
      ),
    ),
  );

const listBlanks = (text: string): readonly string[] =>
  (text.match(/\{\w+\}|<\/?\w+>/g) ?? []).sort((a, b) => a.localeCompare(b));

const [englishTexts, danishTexts] = [listTexts(english), listTexts(danish)];
const hasOwnGrammar = ['lifeStory.wasBuried'];

afterEach(() => showTranslations('en', english));

describe('the translations', () => {
  it('have the same texts in every language', () => {
    expect([...danishTexts.keys()]).toEqual([...englishTexts.keys()]);
  });

  it('leave the same places to fill in in every language', () => {
    const different = [...englishTexts].filter(
      ([key, text]) =>
        !hasOwnGrammar.includes(key) &&
        listBlanks(danishTexts.get(key) ?? '').join() !== listBlanks(text).join(),
    );
    expect(different).toEqual([]);
  });

  it('count in the language that is shown', () => {
    expect(translate('counts.people', { count: 1 })).toBe('1 person');
    expect(translate('counts.people', { count: 1200 })).toBe('1,200 people');
    showTranslations('da', danish);
    expect(translate('counts.people', { count: 1 })).toBe('1 person');
    expect(translate('counts.people', { count: 1200 })).toBe('1.200 personer');
  });
});
