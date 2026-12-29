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
  readonly number: number;
  readonly relation: string;
  readonly story: string;
  readonly events: readonly BookEvent[];
  readonly notes: readonly Note[];
  readonly sources: readonly number[];
}

export interface BookCouple {
  readonly childNumber: number;
  readonly people: readonly BookPerson[];
  readonly children: readonly Person[];
}

export interface BookChapter {
  readonly generation: number;
  readonly title: string;
  readonly couples: readonly BookCouple[];
  readonly missing: readonly string[];
}

export interface FamilyBook {
  readonly start: Person;
  readonly peopleCount: number;
  readonly chapters: readonly BookChapter[];
  readonly sources: readonly BookSource[];
  readonly names: readonly BookPerson[];
}
