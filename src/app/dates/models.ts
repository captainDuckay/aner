import { DateForm, DateSpan } from './types';

export interface GedcomDate {
  readonly text: string;
  readonly shortText: string;
  readonly form: DateForm;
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
