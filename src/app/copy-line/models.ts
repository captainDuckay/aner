import { Point } from '../pan-zoom/models';

export interface LineHandle extends Point {
  // The last one keeps its name when points between the ends go away, so it keeps the focus.
  readonly name: string;
  readonly index: number;
}
