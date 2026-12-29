import { LifeEvent, Note, Person } from '../family-tree/models';

export interface BookSource {
  readonly key: string;
  readonly number: number;
  readonly title: string;
  readonly page: string;
  readonly text: string;
}

export interface BookEvent {
  readonly event: LifeEvent;
  readonly sources: readonly number[];
}

export interface BookPerson {
  readonly person: Person;
  readonly number: string;
  readonly relation: string;
  readonly story: string;
  readonly events: readonly BookEvent[];
  readonly notes: readonly Note[];
  readonly sources: readonly number[];
}

export interface BookChild {
  readonly person: Person;
  readonly number: string;
}

export interface BookFamily {
  readonly key: string;
  readonly people: readonly BookPerson[];
  readonly children: readonly BookChild[];
}

export interface BookChapter {
  readonly generation: number;
  readonly title: string;
  readonly families: readonly BookFamily[];
  readonly missing: readonly string[];
}

export interface Descendant {
  readonly person: Person;
  readonly number: string;
  readonly generation: number;
}

export interface FamilyBook {
  readonly start: Person;
  readonly peopleCount: number;
  readonly chapters: readonly BookChapter[];
  readonly sources: readonly BookSource[];
  readonly names: readonly BookChild[];
}
