import { ScaleLimits } from '../pan-zoom/models';

export const pageWidth = 1000;
export const pageLimits: ScaleLimits = { smallest: 0.05, largest: 12, largestFit: 1.6 };
// A highlight is smaller than a card in a chart, and can be seen closer to the edge.
export const revealMarginPx = 24;
