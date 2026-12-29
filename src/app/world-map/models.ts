import { FamilyPlace } from '../family-places/models';
import { Point } from '../pan-zoom/models';

export interface Land {
  readonly shores: readonly string[];
  readonly borders: readonly string[];
}

export interface Marker {
  readonly place: FamilyPlace;
  readonly point: Point;
  readonly radius: number;
}
