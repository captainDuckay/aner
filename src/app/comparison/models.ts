import { Person } from '../family-tree/models';
import { TreePairs } from '../matching/models';
import { DifferenceKind } from './types';

export interface RecordPlace {
  readonly ownerId: string;
  readonly path: readonly number[];
}

export interface Difference {
  readonly key: string;
  readonly kind: DifferenceKind;
  readonly label: string;
  readonly mine: string;
  readonly theirs: string;
  readonly from: RecordPlace | undefined;
  readonly to: RecordPlace;
  readonly part: string | undefined;
}

export interface PersonDifferences {
  readonly person: Person;
  readonly differences: readonly Difference[];
}

export interface BranchLink {
  readonly person: Person;
  readonly relation: string;
  readonly relative: Person;
  readonly isParent: boolean;
}

export interface Branch {
  readonly key: string;
  readonly links: readonly BranchLink[];
  readonly people: readonly Person[];
  readonly isInLine: boolean;
}

export interface Comparison {
  readonly pairs: TreePairs;
  readonly details: readonly PersonDifferences[];
  readonly branches: readonly Branch[];
  readonly onlyHere: readonly Person[];
  readonly unconnected: readonly Person[];
}
