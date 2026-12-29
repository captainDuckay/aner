import { Person } from '../family-tree/models';

export interface StartSuggestion {
  readonly person: Person;
  readonly ancestorCount: number;
  readonly generations: number;
}

export interface FamilyChoice extends StartSuggestion {
  readonly descendantCount: number;
}

export interface StartFamily {
  readonly key: string;
  readonly name: string;
  readonly peopleCount: number;
  readonly choices: readonly FamilyChoice[];
}

export interface SeparateFamilies {
  readonly families: readonly StartFamily[];
  readonly alone: readonly Person[];
}
