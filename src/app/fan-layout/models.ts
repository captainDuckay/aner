import { Person } from '../family-tree/models';
import { FamilyLine } from '../kinship/types';
import { Bounds, Point } from '../pan-zoom/models';

export interface FanLabel {
  readonly text: string;
  readonly fontSize: number;
  readonly isStrong: boolean;
  readonly arc: string | undefined;
  readonly transform: string | undefined;
}

export interface FanSegment {
  readonly key: string;
  readonly person: Person | undefined;
  readonly line: FamilyLine | undefined;
  readonly isUncertain: boolean;
  readonly generation: number;
  readonly shape: string;
  readonly centre: Point;
  readonly labels: readonly FanLabel[];
}

export interface Fan {
  readonly segments: readonly FanSegment[];
  readonly bounds: Bounds;
}
