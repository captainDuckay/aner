import { TranslationKey } from '../language/types';
import { StepKind } from './types';

export const stepKinds: readonly StepKind[] = [
  'conflict',
  'duplicate',
  'parents',
  'dates',
  'source',
];

export const stepKindLabels: Readonly<Record<StepKind, TranslationKey>> = {
  conflict: 'nextSteps.looksWrong',
  duplicate: 'nextSteps.inTreeTwice',
  parents: 'nextSteps.missingParents',
  dates: 'nextSteps.missingDates',
  source: 'common.noSource',
};

export const stepKindExplanations: Readonly<Record<StepKind, TranslationKey>> = {
  conflict: 'nextSteps.factsThatDoNotFit',
  duplicate: 'nextSteps.probablyTheSamePerson',
  parents: 'nextSteps.endsOfYourLineFind',
  dates: 'nextSteps.peopleYouKnowByName',
  source: 'nextSteps.factsNobodyCouldCheckLater',
};

export const youngestParentAge = 13;
export const oldestMotherAge = 55;
export const oldestFatherAge = 85;
export const youngestSpouseAge = 13;
export const longestLifeYears = 110;
export const fewestYearsToBirthAfterFathersDeath = 1;
export const generationsWithProgress = 6;
export const generationsInLivingMemory = 3;
// Open censuses end between 1921 and 1950, so most people born later died after the last one.
export const firstYearOfOutlivingCensuses = 1880;
