import { StepKind } from './types';

export const stepKinds: readonly StepKind[] = ['conflict', 'parents', 'dates', 'source'];

export const stepKindLabels: Readonly<Record<StepKind, string>> = {
  conflict: 'Looks wrong',
  parents: 'Missing parents',
  dates: 'Missing dates',
  source: 'No source',
};

export const stepKindExplanations: Readonly<Record<StepKind, string>> = {
  conflict: 'Facts that do not fit together. One of them is probably about somebody else.',
  parents: 'The ends of your line. Find a parent here and the tree grows one generation.',
  dates: 'People you know by name, without knowing when they lived.',
  source: 'Facts nobody could check later, because nothing says where they come from.',
};

export const youngestParentAge = 13;
export const oldestMotherAge = 55;
export const oldestFatherAge = 85;
export const youngestSpouseAge = 13;
export const longestLifeYears = 110;
export const fewestYearsToBirthAfterFathersDeath = 1;
export const generationsWithProgress = 6;
