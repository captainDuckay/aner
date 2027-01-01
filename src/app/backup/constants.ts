import { BackupFormat } from './models';
import { version1 } from './version-1';

// These two, and "version" in the manifest, have to stay where they are in every version to come.
// They are how any Aner finds out what it is looking at.
export const manifestName = 'aner.json';
export const formatName = 'aner-backup';

export const readmeName = 'README.txt';
export const gedcomName = 'tree.ged';

// From the oldest to the newest.
export const backupFormats: readonly BackupFormat[] = [{ version: 1, schema: version1 }];
