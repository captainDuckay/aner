import { GedcomRecords } from '../gedcom/types';

// The name of a tree is not in its records, so this remembers which version it belongs to.
export interface Rename {
  readonly at: GedcomRecords;
  readonly before: string;
  readonly title: string;
}

export interface AgentEntry {
  readonly personId: string | undefined;
  readonly description: string;
}
