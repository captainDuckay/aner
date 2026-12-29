import { Sex } from '../family-tree/types';

export interface BloodRelation {
  readonly up: number;
  readonly down: number;
  readonly side: string;
}

export interface KinshipWords {
  readonly startPerson: string;
  readonly describeAncestor: (sex: Sex, path: string) => string;
  readonly describeGeneration: (generation: number) => string;
  readonly describeRelative: (sex: Sex, relation: BloodRelation) => string;
  readonly describeHalfSibling: (sex: Sex) => string;
  readonly describePartner: (name: string) => string;
}
