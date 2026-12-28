import { GedcomRecords } from '../gedcom/types';

export type Relation = 'father' | 'mother' | 'partner' | 'child' | 'sibling';

export type RecordChange = (records: GedcomRecords) => GedcomRecords;
