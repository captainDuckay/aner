import { AssociateRole, Sex } from '../family-tree/types';
import { Relation } from './types';

export interface PersonDraft {
  readonly givenName: string;
  readonly surname: string;
  readonly sex: Sex;
  readonly birthDate: string;
  readonly birthPlace: string;
  readonly isDeceased: boolean;
  readonly deathDate: string;
  readonly deathPlace: string;
}

export interface ReferenceDraft {
  readonly index: number;
  readonly title: string;
  readonly page: string;
}

export interface EventDraft {
  readonly tag: string;
  readonly customLabel: string;
  readonly detail: string;
  readonly date: string;
  readonly place: string;
  readonly note: string;
  readonly references: readonly ReferenceDraft[];
}

export interface SearchDraft {
  readonly place: string;
  readonly result: string;
  readonly date: string;
}

export interface ChildLink {
  readonly familyId: string;
  readonly childId: string;
}

export interface RelativeLink {
  readonly personId: string;
  readonly relation: Relation;
  readonly familyId: string | undefined;
  readonly role?: AssociateRole;
}
