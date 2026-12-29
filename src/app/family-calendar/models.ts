import { CalendarDay } from '../dates/models';

export interface YearlyDay {
  readonly id: string;
  readonly title: string;
  readonly year: number;
  readonly day: CalendarDay;
}
