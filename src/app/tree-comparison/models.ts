import { FamilyTree } from '../family-tree/models';
import { GedcomRecords } from '../gedcom/types';
import { PhotoSource } from '../photo-archive/models';

export interface OtherTree {
  readonly title: string;
  readonly records: GedcomRecords;
  readonly tree: FamilyTree;
  readonly photos: readonly PhotoSource[];
}
