import { Person } from '../family-tree/models';
import { Relation } from '../tree-editing/types';
import { StepKind } from './types';

export interface NextStep {
  readonly key: string;
  readonly kind: StepKind;
  readonly person: Person;
  readonly generation: number;
  readonly title: string;
  readonly reason: string;
  readonly missingParent: Extract<Relation, 'father' | 'mother'> | undefined;
  readonly eventIndex: number | undefined;
  readonly otherId: string | undefined;
}

export interface GenerationProgress {
  readonly generation: number;
  readonly label: string;
  readonly known: number;
  readonly people: number;
  readonly possible: number;
}
