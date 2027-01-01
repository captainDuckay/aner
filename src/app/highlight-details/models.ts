import { HighlightedLine } from '../copy-highlights/types';

export interface RaisedLine {
  readonly from: HighlightedLine;
  readonly by: number;
}
