import { LifeEvent, Person } from '../family-tree/models';

export interface LifeMoment {
  readonly key: string;
  readonly event: LifeEvent;
  readonly age: string;
  readonly relative: Person | undefined;
  readonly title: string;
}
