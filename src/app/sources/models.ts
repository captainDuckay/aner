import { Person } from '../family-tree/models';

export interface SourceFact {
  readonly key: string;
  readonly label: string;
  readonly page: string;
}

export interface SourceUse {
  readonly person: Person;
  readonly facts: readonly SourceFact[];
}

export interface FamilySource {
  readonly key: string;
  readonly id: string | undefined;
  readonly title: string;
  readonly author: string;
  readonly publisher: string;
  readonly uses: readonly SourceUse[];
  readonly factCount: number;
  readonly isUsed: boolean;
}
