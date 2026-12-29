import { Era } from '../dates/types';
import { Person } from '../family-tree/models';

export interface LifespanPeriod {
  readonly start: number;
  readonly era: Era;
  readonly average: number;
  readonly count: number;
}

export interface Lifespans {
  readonly periods: readonly LifespanPeriod[];
  readonly diedYoung: number;
}

export interface NameCount {
  readonly name: string;
  readonly count: number;
}

export interface FamilyRecord {
  readonly label: string;
  readonly person: Person;
  readonly value: string;
}
