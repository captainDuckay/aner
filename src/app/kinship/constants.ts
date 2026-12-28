import { FamilyLine } from './types';

export const familyLines: readonly FamilyLine[] = ['ff', 'fm', 'mf', 'mm'];

export const familyLineLabels: Readonly<Record<FamilyLine, string>> = {
  ff: 'Father’s father',
  fm: 'Father’s mother',
  mf: 'Mother’s father',
  mm: 'Mother’s mother',
};
