import { Reference, Person } from '../family-tree/models';

export interface UnkeptReference {
  readonly key: string;
  readonly reference: Reference;
  readonly url: string;
  readonly people: readonly Person[];
}
