import { Sex } from '../family-tree/types';

export interface BloodRelation {
  readonly up: number;
  readonly down: number;
  readonly side: string;
}

// How many generations up each of them has to go to meet the other.
export interface RelatedCouple {
  readonly fatherUp: number;
  readonly motherUp: number;
  readonly isHalf: boolean;
}

export interface KinshipWords {
  readonly startPerson: string;
  readonly describeAncestor: (sex: Sex, path: string) => string;
  readonly describeGeneration: (generation: number) => string;
  readonly describeRelative: (sex: Sex, relation: BloodRelation) => string;
  readonly describeHalfSibling: (sex: Sex) => string;
  readonly describeStepSibling: (sex: Sex) => string;
  readonly describeCouple: (couple: RelatedCouple) => string;
  readonly describePartner: (name: string) => string;
}
