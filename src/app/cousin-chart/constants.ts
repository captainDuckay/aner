import type { Language } from '../language/types';

export const generationsInChart = 6;
export const generationToStartWith = { mine: 2, theirs: 3 };
export const dictionaries: Readonly<Record<Language, string>> = {
  en: 'https://www.merriam-webster.com/dictionary/removed',
  da: 'https://ordnet.dk/ddo/ordbog?query=grandfætter',
};

export const printedCharts: Readonly<Record<Language, string>> = {
  en: 'cousin-chart',
  da: 'slaegtskabsskema',
};
