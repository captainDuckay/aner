import { BackupFormat } from './models';
import { version1 } from './version-1';

// These two, and "version" in the manifest, have to stay where they are in every version to come.
// They are how any Aner finds out what it is looking at.
export const manifestName = 'aner.json';
export const formatName = 'aner-backup';

export const readmeName = 'README.txt';
export const gedcomName = 'tree.ged';
// Optional sidecar mapping packed archive paths to their original (checksum, size) identity.
// Kept outside aner.json so version-1 readers remain 100% compatible.
export const packedOriginsName = 'packed.json';

// From the oldest to the newest.
export const backupFormats: readonly BackupFormat[] = [{ version: 1, schema: version1 }];
