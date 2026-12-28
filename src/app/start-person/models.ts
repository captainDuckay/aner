import { Person } from '../family-tree/models';

export interface StartSuggestion {
  readonly person: Person;
  readonly ancestorCount: number;
  readonly generations: number;
}
