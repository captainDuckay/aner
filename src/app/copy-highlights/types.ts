import { HighlighterStroke, MarkedArea, ThinLine } from './models';

export type AreaShape = 'box' | 'circle';
export type ThinLineShape = 'underline' | 'arrow';
export type LineShape = ThinLineShape | HighlighterStroke['shape'];
export type HighlightShape = AreaShape | LineShape;
export type MarkedLine = ThinLine | HighlighterStroke;
export type Mark = MarkedArea | MarkedLine;
export type HighlightedArea = MarkedArea & { readonly page: number };
export type HighlightedLine = MarkedLine & { readonly page: number };
export type Highlight = HighlightedArea | HighlightedLine;
