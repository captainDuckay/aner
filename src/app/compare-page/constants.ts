import { TranslationKey } from '../language/types';
import { ComparePart } from './types';

export const entriesPerPage = 15;

export const compareParts: readonly ComparePart[] = [
  'people',
  'details',
  'disagreements',
  'onlyHere',
];

export const comparePartLabels: Readonly<Record<ComparePart, TranslationKey>> = {
  people: 'comparePage.newPeople',
  details: 'comparePage.newDetails',
  disagreements: 'comparePage.disagreements',
  onlyHere: 'comparePage.onlyInYours',
};

export const comparePartExplanations: Readonly<Record<ComparePart, TranslationKey>> = {
  people: 'comparePage.peopleOtherFileKnowsWho',
  details: 'comparePage.thingsOtherFileKnowsOr',
  disagreements: 'comparePage.youCannotBothBeRight',
  onlyHere: 'comparePage.nobodyInOtherFileLooks',
};
