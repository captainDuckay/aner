import { GedcomRecords } from '../gedcom/types';
import { PhotoFile, PhotoSource } from '../photo-archive/models';
import { Schema } from '../schema/models';
import { StoredTree } from '../tree-archive/models';

export interface TreeToBackUp {
  readonly entry: StoredTree;
  readonly records: GedcomRecords;
  readonly photos: readonly PhotoFile[];
}

export interface PackBackupOptions {
  readonly packPhoto?: (photo: PhotoFile, treeId: string) => Promise<PhotoFile>;
  readonly onProgress?: (done: number, total: number) => void;
}

export interface CheckedFile {
  readonly content: Blob;
  readonly checksum: number;
  readonly isDamaged: boolean;
}

export interface BackupContents {
  readonly manifest: unknown;
  readonly files: ReadonlyMap<string, () => Promise<CheckedFile>>;
}

export interface BackupFormat {
  readonly version: number;
  readonly schema: Schema;
  // Turns the contents of a backup in the version before into this one.
  readonly upgrade?: (contents: BackupContents) => BackupContents | Promise<BackupContents>;
}

export interface BackedUpTree {
  readonly id: string;
  readonly title: string;
  readonly savedAt: number;
  readonly createdAt: number;
  readonly changedAt: number;
  readonly photosChangedAt: number | undefined;
  readonly gedcom: string;
  readonly photos: readonly PhotoSource[];
  // Fills up while the photos are read.
  readonly damagedPhotos: ReadonlySet<string>;
}

export interface Backup {
  readonly trees: readonly BackedUpTree[];
  readonly damagedTrees: readonly string[];
}
