import { Bounds } from '../pan-zoom/models';
import { HighlightShape } from './types';

// The place and the size are percent of the page, so they fit it at every size.
export interface Highlight extends Bounds {
  readonly page: number;
  readonly shape: HighlightShape;
}
