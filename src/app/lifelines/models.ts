import { Era } from '../dates/types';
import { Person } from '../family-tree/models';
import { FamilyLine } from '../kinship/types';

export interface Lifeline {
  readonly person: Person;
  readonly line: FamilyLine | undefined;
  readonly startYear: number;
  readonly endYear: number;
  readonly isStartKnown: boolean;
  readonly isEndKnown: boolean;
  readonly left: number;
  readonly width: number;
}

export interface LifelineGroup {
  readonly generation: number;
  readonly label: string;
  readonly lifelines: readonly Lifeline[];
}

export interface YearMark {
  readonly year: number;
  readonly left: number;
}

export interface LifelineChart {
  readonly groups: readonly LifelineGroup[];
  readonly undated: readonly Person[];
  readonly era: Era;
  readonly firstYear: number;
  readonly lastYear: number;
  readonly marks: readonly YearMark[];
}
