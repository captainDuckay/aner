import { languagePaths, languages } from '../language/constants';
import { Language } from '../language/types';

export const languageOfPage = (path: string, chosen: string): Language =>
  languages.find(
    (language) => languagePaths[language] && `${path}/`.includes(`/${languagePaths[language]}`),
  ) ??
  languages.find((language) => language === chosen) ??
  'en';
