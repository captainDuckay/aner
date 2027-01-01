import { Size } from '../pan-zoom/models';

export interface GrayPicture extends Size {
  // From 0 for black to 255 for white, row by row.
  readonly shades: Uint8ClampedArray;
}
