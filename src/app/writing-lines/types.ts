import { Point } from '../pan-zoom/models';

export type InkAt = (point: Point) => number;
// How much ink there is above and below each place along a line. The line itself is in the middle.
export type Strip = readonly Float32Array[];
