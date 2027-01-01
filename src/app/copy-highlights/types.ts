import { MarkedArea, MarkedLine } from './models';

export type AreaShape = 'box' | 'circle';
export type LineShape = 'underline' | 'arrow';
export type HighlightShape = AreaShape | LineShape;
export type Mark = MarkedArea | MarkedLine;
export type HighlightedArea = MarkedArea & { readonly page: number };
export type HighlightedLine = MarkedLine & { readonly page: number };
export type Highlight = HighlightedArea | HighlightedLine;
