import { Citation, Person } from '../family-tree/models';

export interface Reference {
  readonly key: string;
  readonly citation: Citation;
  readonly url: string;
  readonly people: readonly Person[];
}
