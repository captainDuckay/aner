import { Person } from '../family-tree/models';

export interface Anniversary {
  readonly key: string;
  readonly person: Person;
  readonly text: string;
  readonly date: Date;
}
