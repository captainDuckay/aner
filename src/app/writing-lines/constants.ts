// The sizes in pixels fit a picture where a row of writing takes between 14 and 110 of them.
export const stepPx = 3;
export const lowestRowPx = 14;
export const highestRowPx = 110;
export const usualRowPx = 30;
export const reachPx = 130;
export const surroundingsPx = 24;

export const faintestInk = 10;
export const strongestInk = 50;
// Around the page it is darker than this part of how bright the paper is.
export const darkestPaper = 0.6;

// The rest is counted in rows, so large and small writing are treated alike.
export const searchedRows = 0.6;
export const strokeBelowWriting = 0.18;
export const pullTowardsStroke = 6;
export const letterRows = 0.28;
export const smoothedRows = 0.9;
export const rowsPerBend = 3.5;
export const gapBelowWriting = 0.07;

export const mostBends = 5;
export const costOfTurning = 1;
// Less than this, and there is no writing to follow.
export const clearestEdge = 2;

// The paper that is left between a letter and a line, and how softly the line ends there.
export const haloPx = 1;
export const haloSoftnessPx = 2.5;
export const clearInk = 10;
