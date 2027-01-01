import { Size } from '../pan-zoom/models';

export const highlightTag = '_ANERHIGHLIGHT';

export const wholePage = 100;
export const roundingError = 0.1;
export const smallestHighlight: Size = { width: 0.5, height: 0.3 };
export const firstHighlight = { left: 30, top: 45, width: 40, height: 10 };
export const keyboardStep = 1;

// How much of the page is shown around a highlight, so one can see where on the page it is.
export const roomAround = 1.6;
export const smallestView: Size = { width: 50, height: 30 };
