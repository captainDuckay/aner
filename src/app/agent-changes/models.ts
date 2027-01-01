import { Sex } from '../family-tree/types';
import { RecordChange } from '../tree-editing/types';
import { eventTypes } from '../agent-answers/constants';

export interface PlannedChange {
  readonly description: string;
  readonly change: RecordChange;
  readonly personId: string;
}

export interface PersonFacts {
  readonly givenName?: string;
  readonly surname?: string;
  readonly sex?: Sex;
  readonly birthDate?: string;
  readonly birthPlace?: string;
  readonly isDeceased?: boolean;
  readonly deathDate?: string;
  readonly deathPlace?: string;
}

export type LinkName =
  | 'father'
  | 'mother'
  | 'partner'
  | 'child'
  | 'sibling'
  | 'godparent'
  | 'witness';

export interface Connection {
  readonly personId: string;
  readonly relation: LinkName;
  readonly otherParentId?: string;
  readonly isParentOfChildren?: boolean;
}

export interface ParentJudgement {
  readonly answer: 'yes' | 'uncertain' | 'no';
  readonly reason?: string;
}

export interface EventFacts {
  readonly type?: keyof typeof eventTypes;
  readonly partnerId?: string;
  readonly label?: string;
  readonly date?: string;
  readonly place?: string;
  readonly detail?: string;
  readonly note?: string;
  readonly sources?: readonly { readonly title: string; readonly page?: string }[];
}

export interface SearchFacts {
  readonly place: string;
  readonly result?: string;
  readonly date?: string;
}

export interface NameFacts {
  readonly givenName?: string;
  readonly surname?: string;
  readonly kind?: string;
}
