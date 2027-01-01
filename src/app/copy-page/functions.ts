import { boundsAround, toPagePixels, toPercent } from '../drawn-line/functions';
import { Bounds, Point, Size } from '../pan-zoom/models';
import { reachPx, surroundingsPx } from '../writing-lines/constants';
import { followWriting, steadyStroke } from '../writing-lines/functions';
import { GrayPicture } from '../writing-lines/models';
import { mostPicturePixels, pixelsPerScreenPixel } from './constants';

const sizeOf = (source: HTMLImageElement | HTMLCanvasElement): Size =>
  source instanceof HTMLImageElement
    ? { width: source.naturalWidth, height: source.naturalHeight }
    : source;

const readPart = (
  source: HTMLImageElement | HTMLCanvasElement,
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

// An underline along the writing that the stroke was drawn at, or only a steadier stroke when there
// is no writing to follow. All points are percent of the page.
export const underlineOn = (
  source: HTMLImageElement | HTMLCanvasElement | undefined,
  page: Size,
  zoom: number,
  stroke: readonly Point[],
): readonly Point[] => {
  const drawn = toPagePixels(stroke, page);
  const scale = zoom * pixelsPerScreenPixel;
  const part = boundsAround(drawn, (reachPx + surroundingsPx) / scale);
  const picture = source && tryToRead(source, page, part, scale);
  const inPicture = drawn.map(({ x, y }) => ({
    x: (x - part.left) * scale,
    y: (y - part.top) * scale,
  }));
  const followed = picture && followWriting(picture, inPicture);
  return toPercent(
    followed?.map(({ x, y }) => ({ x: x / scale + part.left, y: y / scale + part.top })) ??
      steadyStroke(drawn),
    page,
  );
};
