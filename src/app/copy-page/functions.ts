import { boundsAround, placesAlong, toPagePixels, toPercent } from '../drawn-line/functions';
import { Bounds, Point, Size } from '../pan-zoom/models';
import { reachPx, surroundingsPx } from '../writing-lines/constants';
import { findRoomBetweenInk, followWriting, steadyStroke } from '../writing-lines/functions';
import { GrayPicture } from '../writing-lines/models';
import {
  inkPixelsPerPagePixel,
  mostInkPixels,
  mostPicturePixels,
  pixelsPerScreenPixel,
  strokesPerBend,
} from './constants';
import { PageSource } from './types';

const sizeOf = (source: PageSource): Size =>
  source instanceof HTMLImageElement
    ? { width: source.naturalWidth, height: source.naturalHeight }
    : source;

const readPart = (
  source: PageSource,
  page: Size,
  part: Bounds,
  scale: number,
): GrayPicture | undefined => {
  const { width: widthPx } = sizeOf(source);
  const width = Math.ceil(part.width * scale);
  const height = Math.ceil(part.height * scale);
  if (widthPx === 0 || width * height > mostPicturePixels) return undefined;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return undefined;
  const perUnit = widthPx / page.width;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(
    source,
    part.left * perUnit,
    part.top * perUnit,
    part.width * perUnit,
    part.height * perUnit,
    0,
    0,
    width,
    height,
  );
  const { data } = context.getImageData(0, 0, width, height);
  const shades = new Uint8ClampedArray(width * height);
  for (let index = 0; index < shades.length; index += 1) {
    const [red, green, blue] = [data[index * 4], data[index * 4 + 1], data[index * 4 + 2]];
    shades[index] = 0.299 * red + 0.587 * green + 0.114 * blue;
  }
  return { width, height, shades };
};

// A browser can refuse to tell what is in a drawing (SVG) that has a web page inside it.
const tryToRead: typeof readPart = (...part) => {
  try {
    return readPart(...part);
  } catch {
    return undefined;
  }
};

const hasEnoughPixels = (source: PageSource, page: Size): boolean =>
  sizeOf(source).width >= page.width * inkPixelsPerPagePixel;

// A PDF is drawn again each time it is zoomed in. After this many pixels the ink is the same.
export const chooseClearer = (
  before: PageSource | undefined,
  next: PageSource,
  page: Size,
): PageSource => (before && hasEnoughPixels(before, page) ? before : next);

// A picture of the page that is solid where there is room for a line, and empty at the writing.
export const drawRoom = async (source: PageSource, page: Size): Promise<Blob | undefined> => {
  const { width, height } = page;
  const scale = Math.min(inkPixelsPerPagePixel, Math.sqrt(mostInkPixels / (width * height)));
  const picture = tryToRead(source, page, { left: 0, top: 0, width, height }, scale);
  if (!picture) return undefined;
  const canvas = new OffscreenCanvas(picture.width, picture.height);
  const context = canvas.getContext('2d');
  if (!context) return undefined;
  const drawing = context.createImageData(picture.width, picture.height);
  findRoomBetweenInk(picture).forEach((room, index) => (drawing.data[index * 4 + 3] = room));
  context.putImageData(drawing, 0, 0);
  return canvas.convertToBlob();
};

// The line under the writing that a stroke was drawn at, when there is clear writing there. All
// points are percent of the page.
export const findWriting = (
  source: PageSource | undefined,
  page: Size,
  zoom: number,
  stroke: readonly Point[],
): readonly Point[] | undefined => {
  const drawn = toPagePixels(stroke, page);
  const scale = zoom * pixelsPerScreenPixel;
  const part = boundsAround(drawn, (reachPx + surroundingsPx) / scale);
  const picture = source && tryToRead(source, page, part, scale);
  const inPicture = drawn.map(({ x, y }) => ({
    x: (x - part.left) * scale,
    y: (y - part.top) * scale,
  }));
  const followed = picture && followWriting(picture, inPicture);
  return (
    followed &&
    toPercent(
      followed.map(({ x, y }) => ({ x: x / scale + part.left, y: y / scale + part.top })),
      page,
    )
  );
};

export const steadyOn = (page: Size, stroke: readonly Point[]): readonly Point[] =>
  toPercent(steadyStroke(toPagePixels(stroke, page)), page);

// The same curve as more points, so it can be followed again as if it was drawn by hand.
export const drawAgain = (page: Size, points: readonly Point[]): readonly Point[] =>
  toPercent(placesAlong(toPagePixels(points, page), strokesPerBend), page);
