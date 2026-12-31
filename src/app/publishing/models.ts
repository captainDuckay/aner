import { GedcomRecords } from '../gedcom/types';
import { Person } from '../family-tree/models';
import { PrivacyReason } from './types';

export interface PublishingChoices {
  readonly now: Date;
  readonly startId: string | undefined;
  readonly includesNotes: boolean;
  readonly includesAdditions: boolean;
  readonly includesCopies: boolean;
  readonly keepsEveryone?: boolean;
  readonly photoFiles: ReadonlySet<string>;
}

export interface PrivatePerson {
  readonly person: Person;
  readonly reason: PrivacyReason;
  readonly isLeftOut: boolean;
}

export interface WithheldText {
  readonly person: Person | undefined;
  readonly text: string;
}

export interface PublicTree {
  readonly records: GedcomRecords;
  readonly publicCount: number;
  readonly privatePeople: readonly PrivatePerson[];
  readonly withheldTexts: readonly WithheldText[];
  readonly photoFiles: readonly string[];
}

export interface NamedPerson {
  readonly id: string;
  readonly givenNames: ReadonlySet<string>;
  readonly names: ReadonlySet<string>;
}
