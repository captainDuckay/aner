import { GedcomRecords } from '../gedcom/types';

export interface StoredTree {
  readonly id: string;
  readonly title: string;
  readonly fileName: string;
  readonly peopleCount: number;
  readonly createdAt: number;
  readonly changedAt: number;
  // When it was saved to a file. The name stays, because trees are stored in browsers with it.
  readonly keptAt: number;
  readonly photosChangedAt?: number;
  readonly photosKeptAt?: number;
  readonly file: LinkedFile | undefined;
}

export interface LinkedFile {
  readonly handle: FileSystemFileHandle;
  readonly modifiedAt: number;
}

export interface TreeContent {
  readonly gedcom: string;
  readonly records: GedcomRecords;
}

export interface OpenedTree {
  readonly entry: StoredTree;
  readonly gedcom: string;
  readonly records: GedcomRecords | undefined;
}

export interface ArchiveChange {
  readonly treeId: string;
  readonly isRemoved: boolean;
}
