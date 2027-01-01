import { HighlightShape } from '../copy-highlights/types';
import { AssociateRole, Sex } from '../family-tree/types';
import { Bounds, Point } from '../pan-zoom/models';
import { RecordChange } from '../tree-editing/types';
import { eventTypes } from '../agent-answers/constants';

export interface PlannedChange {
  readonly description: string;
  readonly change: RecordChange;
  readonly personId?: string;
  // Says how the tree is looked at, so the person has nothing new to save.
  readonly isPreference?: boolean;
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

export type LinkName = 'father' | 'mother' | 'partner' | 'child' | 'sibling' | AssociateRole;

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

export interface CitedSource {
  readonly citation?: number;
  readonly title?: string;
  readonly page?: string;
}

export interface EventFacts {
  readonly type?: keyof typeof eventTypes;
  readonly partnerId?: string;
  readonly label?: string;
  readonly date?: string;
  readonly place?: string;
  readonly detail?: string;
  readonly note?: string;
  readonly sources?: readonly CitedSource[];
}

export interface FileFacts {
  readonly caption?: string;
  readonly isMainPhoto?: boolean;
}

export interface HighlightFacts extends Partial<Bounds> {
  readonly page?: number;
  readonly shape?: HighlightShape;
  readonly points?: readonly Point[];
  readonly thickness?: number;
}

export interface SearchFacts {
  readonly place?: string;
  readonly result?: string;
  readonly date?: string;
}

export interface NameFacts {
  readonly givenName?: string;
  readonly surname?: string;
  readonly kind?: string;
}
