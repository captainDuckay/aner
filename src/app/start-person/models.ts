import { Person } from '../family-tree/models';

export interface StartSuggestion {
  readonly person: Person;
  readonly ancestorCount: number;
  readonly generations: number;
}

export interface FamilyChoice extends StartSuggestion {
  readonly descendantCount: number;
}

export interface SeparateFamily {
  readonly key: string;
  readonly name: string;
  readonly peopleCount: number;
  readonly choices: readonly FamilyChoice[];
}

export interface SeparateFamilies {
  readonly families: readonly SeparateFamily[];
  readonly alone: readonly Person[];
}
