import { Size } from '../pan-zoom/models';
import { HighlightShape, Mark } from './types';

export const highlightTag = '_ANERHIGHLIGHT';

export const wholePage = 100;
export const roundingError = 0.1;
export const smallestHighlight: Size = { width: 0.5, height: 0.3 };
export const shortestLine = 0.5;
export const thinnestHighlighter = 0.1;
export const mostPoints = 20;
const firstPoints = [30, 50, 70].map((x) => ({ x, y: 50 }));
const firstArea = { left: 30, top: 45, width: 40, height: 10 };
export const firstMarks: Readonly<Record<HighlightShape, Mark>> = {
  box: { shape: 'box', ...firstArea },
  circle: { shape: 'circle', ...firstArea },
  highlighter: { shape: 'highlighter', points: firstPoints, thickness: 2 },
  underline: { shape: 'underline', points: firstPoints },
  arrow: {
    shape: 'arrow',
    points: [
      { x: 65, y: 58 },
      { x: 50, y: 50 },
    ],
  },
};
export const keyboardStep = 1;

// How much of the page is shown around a highlight, so one can see where on the page it is.
export const roomAround = 1.6;
export const smallestView: Size = { width: 50, height: 30 };
