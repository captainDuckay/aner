import { Person } from '../family-tree/models';
import { SortColumn } from './types';

export interface PersonRow {
  readonly person: Person;
  readonly born: string;
  readonly birthPlace: string;
  readonly died: string;
  readonly relation: string;
  readonly sortKeys: Readonly<Record<SortColumn, string | number>>;
}

export interface PeopleFilter {
  readonly text: string;
  readonly evidence: string;
  readonly onlyAncestors: boolean;
}

export interface Sorting {
  readonly column: SortColumn;
  readonly isDescending: boolean;
}
