import { Person } from '../family-tree/models';
import { TimeEntryKind } from './types';

export interface TimeEntryFacts {
  readonly key: string;
  readonly kind: TimeEntryKind;
  readonly sortValue: number;
  readonly when: string;
  readonly title: string;
  readonly detail: string;
  readonly age: string;
  readonly person: Person | undefined;
  readonly url: string | undefined;
}
