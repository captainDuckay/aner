import { TranslationKey } from '../language/types';
import { SortColumn } from './types';

export const peopleColumns: readonly {
  readonly column: SortColumn;
  readonly label: TranslationKey;
}[] = [
  { column: 'name', label: 'common.name' },
  { column: 'born', label: 'common.born' },
  { column: 'birthPlace', label: 'common.birthplace' },
  { column: 'died', label: 'common.died' },
  { column: 'relation', label: 'peopleTable.relation' },
  { column: 'evidence', label: 'peopleTable.evidence' },
];
