import { GedcomRecords } from '../gedcom/types';

export type Relation = 'father' | 'mother' | 'partner' | 'child' | 'sibling' | 'associate';

export type RecordChange = (records: GedcomRecords) => GedcomRecords;

export type EditTree = (description: string, change: RecordChange) => void;
