import { highlightTag } from '../copy-highlights/constants';
import { releasedTag } from '../publishing/constants';
import { dismissedTag } from '../tree-editing/constants';

export const addedTag = '_ANERADDED';
export const correctedTag = '_ANERCORRECTED';
export const changeDateTags: readonly string[] = [addedTag, correctedTag];

export const lastChangeTag = 'CHAN';
// MyHeritage writes this one instead.
export const otherLastChangeTag = '_UPD';

export const datedRecordTags: readonly string[] = ['INDI', 'FAM', 'SOUR'];

export const linkTags: readonly string[] = ['FAMC', 'FAMS'];
export const partTags: readonly string[] = ['SOUR', 'NOTE', 'SNOTE', 'OBJE'];
export const factTags: readonly string[] = ['NAME', 'ASSO', ...partTags, ...linkTags];

// What Aner and other programs keep for themselves, and no news about the family.
export const bookkeepingTags: ReadonlySet<string> = new Set([
  ...changeDateTags,
  lastChangeTag,
  otherLastChangeTag,
  '_PRIM',
  highlightTag,
  dismissedTag,
  releasedTag,
]);
