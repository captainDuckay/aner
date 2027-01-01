import { FamilyTree, Person } from '../family-tree/models';
import { GedcomRecords } from '../gedcom/types';
import { RelationFinder } from '../kinship/types';
import { EntryKind } from './types';

export interface OpenTree {
  readonly records: GedcomRecords;
  readonly tree: FamilyTree;
  readonly start: Person | undefined;
  readonly living: ReadonlySet<string>;
  readonly relationOf: RelationFinder;
}

export interface EntryAddress {
  readonly ownerId: string;
  readonly index: number;
}

export interface Entry extends EntryAddress {
  readonly kind: EntryKind;
}
