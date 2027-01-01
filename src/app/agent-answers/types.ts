import { CopiedFile, OwnFile } from './models';

export type EntryKind = 'event' | 'name' | 'note' | 'search' | 'tie';

export type FoundFile = OwnFile | CopiedFile;
