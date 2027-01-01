import { Bounds, Point } from '../pan-zoom/models';
import { AreaShape, LineShape } from './types';

// Every place and size is percent of the page, so a mark fits it at every size.
export interface MarkedArea extends Bounds {
  readonly shape: AreaShape;
}

// An underline goes through all of its points, and an arrow from the first to the one it points at.
export interface MarkedLine {
  readonly shape: LineShape;
  readonly points: readonly Point[];
}
