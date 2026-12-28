import { ComparePart } from './types';

export const entriesPerPage = 15;

export const compareParts: readonly ComparePart[] = [
  'people',
  'details',
  'disagreements',
  'onlyHere',
];

export const comparePartLabels: Readonly<Record<ComparePart, string>> = {
  people: 'New people',
  details: 'New details',
  disagreements: 'Disagreements',
  onlyHere: 'Only in yours',
};

export const comparePartExplanations: Readonly<Record<ComparePart, string>> = {
  people: 'People the other file knows, who are related to someone in your tree.',
  details: 'Things the other file knows, or knows more exactly, about people you both have.',
  disagreements: 'You cannot both be right. Look for the source before you change yours.',
  onlyHere: 'Nobody in the other file looks like them. There is nothing to do here.',
};
