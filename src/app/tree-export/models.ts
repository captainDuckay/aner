import { GedcomRecords } from '../gedcom/types';

export interface Snapshot {
  readonly treeId: string | undefined;
  readonly title: string;
  readonly records: GedcomRecords;
}
