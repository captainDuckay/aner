import { describe, expect, it } from 'vite-plus/test';
import { languageOfPage } from './functions';

describe('languageOfPage', () => {
  it.each([
    ['/da', 'en', 'da'],
    ['/da/', 'en', 'da'],
    ['/da/free-archives/', 'en', 'da'],
    ['/', 'da', 'da'],
    ['/', 'fr', 'en'],
    ['/dates/', 'en', 'en'],
  ])('reads %s, marked %s, as %s', (path, chosen, language) => {
    expect(languageOfPage(path, chosen)).toBe(language);
  });
});
