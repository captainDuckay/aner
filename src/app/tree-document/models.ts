import { GedcomRecords } from '../gedcom/types';
import { LinkedFile } from '../tree-archive/models';

export interface History {
  readonly past: readonly GedcomRecords[];
  readonly present: GedcomRecords;
  readonly future: readonly GedcomRecords[];
}

export interface SavedFile {
  readonly treeId: string | undefined;
  readonly records: GedcomRecords;
  readonly photosChangedAt?: number;
  readonly file?: LinkedFile;
  readonly includesPhotos: boolean;
}
