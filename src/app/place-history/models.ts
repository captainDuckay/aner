import type { Point } from '../pan-zoom/models';
import type { Herd, Sight, YearCount } from './types';

export interface Parish extends Point {
  readonly name: string;
  readonly isTown?: boolean;
  readonly page: string;
  readonly laterPage?: string;
  readonly people?: readonly YearCount[];
  readonly homes?: number;
  readonly work?: readonly number[];
  readonly animals?: Herd;
  readonly sights?: readonly Sight[];
}

export interface PlaceHistory {
  readonly parishes: readonly Parish[];
  readonly stations: string;
}

export interface Station extends Point {
  readonly name: string;
  readonly year: number;
}

export interface NearStation extends Station {
  readonly km: number;
}

export interface PlaceFacts {
  readonly parish: Parish | undefined;
  readonly isNearby: boolean;
  readonly station: NearStation | undefined;
}

export interface HistoryFinder {
  readonly factsAbout: (point: Point, texts: readonly string[]) => PlaceFacts;
}
