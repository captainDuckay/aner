import { FamilyTree, Media, Person, Reference, SourceCopy } from '../family-tree/models';
import { GedcomRecords } from '../gedcom/types';
import { RelationFinder } from '../kinship/types';
import { EntryKind } from './types';

export interface OpenTree {
  readonly records: GedcomRecords;
  readonly tree: FamilyTree;
  readonly start: Person | undefined;
  readonly living: ReadonlySet<string>;
  readonly relationOf: RelationFinder;
  readonly storedFiles: ReadonlySet<string>;
}

export interface OwnFile {
  readonly media: Media;
  readonly reference?: undefined;
}

export interface CopiedFile {
  readonly media: SourceCopy;
  readonly reference: Reference;
}

export interface EntryAddress {
  readonly ownerId: string;
  readonly index: number;
}

export interface Entry extends EntryAddress {
  readonly kind: EntryKind;
}
