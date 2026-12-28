import { Person } from '../family-tree/models';
import { FamilyLine } from './types';

export interface Ancestor {
  readonly key: string;
  readonly person: Person;
  readonly path: string;
  readonly generation: number;
  readonly line: FamilyLine | undefined;
}
