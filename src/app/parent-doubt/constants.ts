import { Doubt } from '../family-tree/types';
import { TranslationKey } from '../language/types';

export const doubtAnswers: readonly {
  readonly value: Doubt | '';
  readonly label: TranslationKey;
}[] = [
  { value: '', label: 'parentDoubt.yes' },
  { value: 'uncertain', label: 'parentDoubt.notCertain' },
  { value: 'disproved', label: 'parentDoubt.no' },
];
