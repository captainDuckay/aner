import { TranslationKey } from '../language/types';
import { StepKind } from './types';

export const stepKinds: readonly StepKind[] = ['conflict', 'parents', 'dates', 'source'];

export const stepKindLabels: Readonly<Record<StepKind, TranslationKey>> = {
  conflict: 'nextSteps.looksWrong',
  parents: 'nextSteps.missingParents',
  dates: 'nextSteps.missingDates',
  source: 'common.noSource',
};

export const stepKindExplanations: Readonly<Record<StepKind, TranslationKey>> = {
  conflict: 'nextSteps.factsThatDoNotFit',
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
