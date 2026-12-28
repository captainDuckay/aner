import { DateSpan } from './types';

export interface GedcomDate {
  readonly text: string;
  readonly shortText: string;
  readonly year: number | undefined;
  readonly sortValue: number;
  readonly span: DateSpan | undefined;
}

export interface WrittenDate {
  readonly value: string;
  readonly text: string;
  readonly isUnderstood: boolean;
}
