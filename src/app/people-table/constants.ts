import { SortColumn } from './types';

export const peopleColumns: readonly { readonly column: SortColumn; readonly label: string }[] = [
  { column: 'name', label: 'Name' },
  { column: 'born', label: 'Born' },
  { column: 'birthPlace', label: 'Birthplace' },
  { column: 'died', label: 'Died' },
  { column: 'relation', label: 'Relation' },
  { column: 'evidence', label: 'Evidence' },
];
