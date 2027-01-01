import { Highlight } from '../copy-highlights/models';
import { GedcomDate } from '../dates/models';
import { RecordPlace } from '../gedcom/models';
import { AssociateRole, Doubt, Evidence, ParentKind, Sex } from './types';

export interface Note {
  readonly index: number;
  readonly text: string;
}

export interface Search {
  readonly index: number;
  readonly place: string;
  readonly result: string;
  readonly date: GedcomDate | undefined;
}

export interface Reference extends RecordPlace {
  readonly index: number;
  readonly sourceId: string | undefined;
  readonly title: string;
  readonly publisher: string;
  readonly page: string;
  readonly text: string;
  readonly link: string;
  readonly isOtherPeoplesTree: boolean;
  readonly copies: readonly SourceCopy[];
}

export interface Position {
  readonly longitude: number;
  readonly latitude: number;
}

export interface LifeEvent {
  readonly key: string;
  readonly ownerId: string;
  readonly index: number;
  readonly tag: string;
  readonly label: string;
  readonly detail: string;
  readonly date: GedcomDate | undefined;
  readonly place: string;
  readonly position: Position | undefined;
  readonly address: string;
  readonly age: string;
  readonly cause: string;
  readonly notes: readonly Note[];
  readonly references: readonly Reference[];
  readonly partnerId: string | undefined;
}

export interface Associate {
  readonly personId: string;
  readonly index: number | undefined;
  readonly role: AssociateRole | undefined;
  readonly text: string;
}

export interface Crop {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface Media {
  readonly key: string;
  readonly ownerId: string;
  readonly index: number | undefined;
  readonly title: string;
  readonly file: string;
  readonly format: string;
  readonly isPreferred: boolean;
  readonly crop: Crop | undefined;
}

// What a source said, kept with the tree. It has no position when it belongs to the source itself.
export interface SourceCopy extends Media {
  readonly position: number | undefined;
  readonly highlights: readonly Highlight[];
  readonly addedOn: GedcomDate | undefined;
}

export interface ParentKinds {
  readonly father: ParentKind;
  readonly mother: ParentKind;
}

// How sure it is that someone is a child of a family. It holds for both parents at once.
export interface ParentLink {
  readonly doubt: Doubt | undefined;
  readonly note: string;
}

export interface Family {
  readonly id: string;
  readonly fatherId: string | undefined;
  readonly motherId: string | undefined;
  readonly childIds: readonly string[];
  readonly disprovedChildIds: readonly string[];
  readonly parentKinds: ReadonlyMap<string, Partial<ParentKinds>>;
  readonly events: readonly LifeEvent[];
  readonly notes: readonly Note[];
  readonly references: readonly Reference[];
  readonly media: readonly Media[];
}

export interface OtherName {
  readonly name: string;
  readonly kind: string;
  readonly index: number | undefined;
}

export interface Person {
  readonly id: string;
  readonly externalId: string;
  readonly name: string;
  readonly givenName: string;
  readonly surname: string;
  readonly otherNames: readonly OtherName[];
  readonly associates: readonly Associate[];
  readonly sex: Sex;
  readonly events: readonly LifeEvent[];
  readonly birth: LifeEvent | undefined;
  readonly death: LifeEvent | undefined;
  readonly isDeceased: boolean;
  readonly lifespan: string;
  readonly occupation: string;
  readonly notes: readonly Note[];
  readonly searches: readonly Search[];
  readonly references: readonly Reference[];
  readonly media: readonly Media[];
  readonly parentFamilyIds: readonly string[];
  readonly disprovedFamilyIds: readonly string[];
  readonly parentKinds: ReadonlyMap<string, ParentKinds>;
  readonly parentLinks: ReadonlyMap<string, ParentLink>;
  readonly partnerFamilyIds: readonly string[];
  // Missing for someone who is hidden, because their sources are hidden with them.
  readonly evidence: Evidence | undefined;
  readonly searchText: string;
}

export interface FamilyTree {
  readonly people: ReadonlyMap<string, Person>;
  readonly families: ReadonlyMap<string, Family>;
}

export interface Partnership {
  readonly family: Family;
  readonly partner: Person | undefined;
  readonly children: readonly Person[];
}
