import { Bounds, Point } from '../pan-zoom/models';
import { AreaShape, ThinLineShape } from './types';

// Every place and size is percent of the page, so a mark fits it at every size.
export interface MarkedArea extends Bounds {
  readonly shape: AreaShape;
}

// An underline goes through all of its points, and an arrow from the first to the one it points at.
export interface ThinLine {
  readonly shape: ThinLineShape;
  readonly points: readonly Point[];
}

// Goes through the middle of the writing, and is as thick as the writing is tall. The thickness is
// percent of the height of the page.
export interface HighlighterStroke {
  readonly shape: 'highlighter';
  readonly points: readonly Point[];
  readonly thickness: number;
}
