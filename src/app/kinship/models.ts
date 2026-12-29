import { Person } from '../family-tree/models';
import { FamilyLine } from './types';

export interface Ancestor {
  readonly key: string;
  readonly person: Person;
  readonly path: string;
  readonly generation: number;
  readonly line: FamilyLine | undefined;
}

export interface ParentStep {
  readonly child: Person;
  readonly parent: Person;
}

export interface RelationPath {
  readonly shared: readonly Person[];
  readonly toStart: readonly Person[];
  readonly toPerson: readonly Person[];
  readonly startPartner: Person | undefined;
  readonly partner: Person | undefined;
}
