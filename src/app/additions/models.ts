import { GedcomDate } from '../dates/models';
import { Person } from '../family-tree/models';

export interface Addition {
  readonly key: string;
  readonly people: readonly Person[];
  readonly isNewPerson: boolean;
  readonly added: string;
  readonly corrected: string;
}

export interface AdditionDay {
  readonly key: string;
  readonly date: GedcomDate;
  readonly additions: readonly Addition[];
}
