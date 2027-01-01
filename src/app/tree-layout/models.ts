import { Person } from '../family-tree/models';
import { FamilyLine } from '../kinship/types';
import { Bounds } from '../pan-zoom/models';
import { Edge, Orientation } from './types';

export interface CardSize {
  readonly width: number;
  readonly height: number;
}

export interface CardToggle {
  readonly key: string;
  readonly isOpen: boolean;
  readonly hiddenCount: number;
  readonly addsParents: boolean;
  readonly edge: Edge;
}

export interface MissingParent {
  readonly childId: string;
  readonly relation: 'father' | 'mother';
  readonly familyId: string | undefined;
}

export interface OtherParents {
  readonly childId: string;
  readonly familyId: string;
  readonly people: readonly Person[];
  readonly edge: Edge;
}

export interface ChartCard {
  readonly key: string;
  readonly person: Person | undefined;
  readonly missing: MissingParent | undefined;
  readonly x: number;
  readonly y: number;
  readonly role: 'centre' | 'relative' | 'partner';
  readonly line: FamilyLine | undefined;
  readonly toggles: readonly CardToggle[];
  readonly otherParents: OtherParents | undefined;
  readonly isRepeated: boolean;
}

export interface ChartLink {
  readonly key: string;
  readonly path: string;
  readonly line: FamilyLine | undefined;
  readonly isByBirth: boolean;
  readonly isUncertain: boolean;
}

export interface Chart {
  readonly cards: readonly ChartCard[];
  readonly links: readonly ChartLink[];
  readonly bounds: Bounds;
}

export interface ChartOptions {
  readonly orientation: Orientation;
  readonly generations: number;
  readonly toggledKeys: ReadonlySet<string>;
  readonly offersParents?: boolean;
}

export interface Branch<T> {
  readonly data: T;
  readonly breadth: number;
  readonly children: readonly Branch<T>[];
}

export interface PlacedBranch<T> {
  readonly data: T;
  readonly depth: number;
  readonly centre: number;
  readonly children: readonly PlacedBranch<T>[];
}
