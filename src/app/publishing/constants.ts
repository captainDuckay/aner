import { TranslationKey } from '../language/types';
import { dismissedTag } from '../tree-editing/constants';
import { PrivacyReason } from './types';

// Danish law applies the rules about personal data for this long after a death.
export const protectedYearsAfterDeath = 10;
export const youngestLikelyParentYears = 13;
export const oldestLikelyParentYears = 100;

export const releasedTag = '_ANERPUBLIC';
export const confidentialNotice = 'privacy';

export const memberTags: readonly string[] = ['HUSB', 'WIFE', 'CHIL'];
export const familyLinkTags: readonly string[] = ['FAMS', 'FAMC'];
export const namePieceTags: readonly string[] = [
  'NAME',
  'GIVN',
  'SURN',
  'NPFX',
  'NSFX',
  'SPFX',
  'NICK',
  '_MARNM',
];
export const noteTags: readonly string[] = ['NOTE', 'SNOTE'];

// How to reach someone, numbers that identify them, and what programs write for themselves.
export const neverPublishedTags: readonly string[] = [
  'PHON',
  'EMAIL',
  '_EMAIL',
  'FAX',
  'SSN',
  'IDNO',
  'RESN',
  'SUBM',
  'CHAN',
  'CREA',
  '_UPD',
  dismissedTag,
  releasedTag,
];

export const shortestTellingName = 3;
export const wordsBeforeName = 1;
export const wordsAfterName = 3;

export const reasonLabels: Readonly<Record<PrivacyReason, TranslationKey>> = {
  confidential: 'publishing.markedConfidential',
  recentDeath: 'publishing.diedRecently',
  undatedDeath: 'publishing.deathWithoutDate',
  maybeAlive: 'publishing.mayBeAlive',
  undated: 'publishing.noDates',
};
