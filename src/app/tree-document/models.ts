import { GedcomRecords } from '../gedcom/types';

export interface History {
  readonly past: readonly GedcomRecords[];
  readonly present: GedcomRecords;
  readonly future: readonly GedcomRecords[];
}
