import { FromSchema } from '../schema/types';
import { version1 } from './version-1';

export type BackupManifest = FromSchema<typeof version1>;

export type BackupProblemKind = 'damaged' | 'newer';
