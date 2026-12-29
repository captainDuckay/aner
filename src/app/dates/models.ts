import { DateForm, DateSpan, Era } from './types';

export interface GedcomDate {
  readonly text: string;
  readonly shortText: string;
  readonly form: DateForm;
  readonly era: Era;
  // Years before the era are zero or less, so ages and order come out right.
  readonly year: number | undefined;
  readonly sortValue: number;
  readonly span: DateSpan | undefined;
}

export interface WrittenDate {
  readonly value: string;
  readonly text: string;
  readonly isUnderstood: boolean;
}

export interface CalendarDay {
  readonly month: number;
  readonly day: number;
}
