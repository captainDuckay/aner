import { wholePage } from '../copy-highlights/constants';
import { keepThickness } from '../copy-highlights/functions';
import { MarkedLine } from '../copy-highlights/types';
import { boundsAround, placesAlong, toPagePixels, toPercent } from '../drawn-line/functions';
import { Bounds, Point, Size } from '../pan-zoom/models';
import { reachPx, surroundingsPx } from '../writing-lines/constants';
import {
  coverWriting,
  findPaper,
  findRoomBetweenInk,
  followWriting,
  steadyStroke,
} from '../writing-lines/functions';
import { GrayPicture } from '../writing-lines/models';
import {
  brightPaper,
  inkPixelsPerPagePixel,
  mostInkPixels,
  mostLight,
  mostPicturePixels,
  paperSamplePx,
  pixelsPerScreenPixel,
  strokesPerBend,
} from './constants';
import { PageSource } from './types';

// What is outside the page would count as white paper.
const keepOnPaper = ({ left, top, width, height }: Bounds, page: Size): Bounds => {
  const [x, y] = [Math.max(0, left), Math.max(0, top)];
  return {
    left: x,
    top: y,
    width: Math.min(page.width, left + width) - x,
    height: Math.min(page.height, top + height) - y,
  };
};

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

// How much light a highlighter needs below it, so its colour is clear on paper that is grey.
export const findLight = (source: PageSource, { width, height }: Size): number => {
  const whole = { left: 0, top: 0, width, height };
  const picture = tryToRead(source, { width, height }, whole, paperSamplePx / width);
  return picture ? Math.min(Math.max(0, 1 - findPaper(picture) / brightPaper), mostLight) : 0;
};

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

// The same line where the writing is that it was drawn at, when there is clear writing there: under
// it, or all over it.
export const fitToWriting = <Line extends MarkedLine>(
  source: PageSource | undefined,
  page: Size,
  zoom: number,
  line: Line,
): Line | undefined => {
  const drawn = toPagePixels(line.points, page);
  const scale = zoom * pixelsPerScreenPixel;
  const part = keepOnPaper(boundsAround(drawn, (reachPx + surroundingsPx) / scale), page);
  const picture = source && tryToRead(source, page, part, scale);
  const inPicture = drawn.map(({ x, y }) => ({
    x: (x - part.left) * scale,
    y: (y - part.top) * scale,
  }));
  const toPage = (points: readonly Point[]): readonly Point[] =>
    toPercent(
      points.map(({ x, y }) => ({ x: x / scale + part.left, y: y / scale + part.top })),
      page,
    );
  if (line.shape === 'highlighter') {
    const covered = picture && coverWriting(picture, inPicture);
    const thickness = ((covered?.thickness ?? 0) / scale / page.height) * wholePage;
    return (
      covered && { ...line, points: toPage(covered.points), thickness: keepThickness(thickness) }
    );
  }
  const followed = picture && followWriting(picture, inPicture);
  return followed && { ...line, points: toPage(followed) };
};

export const steadyOn = (page: Size, stroke: readonly Point[]): readonly Point[] =>
  toPercent(steadyStroke(toPagePixels(stroke, page)), page);

// The same curve as more points, so it can be followed again as if it was drawn by hand.
export const drawAgain = (page: Size, points: readonly Point[]): readonly Point[] =>
  toPercent(placesAlong(toPagePixels(points, page), strokesPerBend), page);
