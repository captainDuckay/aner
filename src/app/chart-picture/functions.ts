import { Bounds } from '../pan-zoom/models';
import {
  largestPictureScale,
  longestPictureSide,
  mostPicturePixels,
  pictureMargin,
  signature,
  smallestPictureScale,
} from './constants';
import { PictureSize, TextLine } from './models';

type Place = (box: DOMRect) => DOMRect;

export const measurePicture = ({
  width,
  height,
}: Pick<Bounds, 'width' | 'height'>): PictureSize => {
  const [fullWidth, fullHeight] = [width, height].map((side) => side + 2 * pictureMargin);
  const scale = Math.min(
    largestPictureScale,
    longestPictureSide / Math.max(fullWidth, fullHeight),
    Math.sqrt(mostPicturePixels / (fullWidth * fullHeight)),
  );
  return {
    width: Math.floor(fullWidth * scale),
    height: Math.floor(fullHeight * scale),
    scale,
  };
};

export const isReadableAsPicture = (bounds: Bounds): boolean =>
  measurePicture(bounds).scale >= smallestPictureScale;

export const findCoverCrop = (
  image: { readonly width: number; readonly height: number },
  frame: { readonly width: number; readonly height: number },
): readonly [left: number, top: number, width: number, height: number] => {
  const scale = Math.max(frame.width / image.width, frame.height / image.height);
  const [width, height] = [frame.width / scale, frame.height / scale];
  return [(image.width - width) / 2, (image.height - height) / 2, width, height];
};

const isHidden = (element: Element, { display, visibility, opacity }: CSSStyleDeclaration) =>
  display === 'none' ||
  visibility === 'hidden' ||
  opacity === '0' ||
  element.classList.contains('no-print');

const describeFont = ({ fontStyle, fontWeight, fontSize, fontFamily }: CSSStyleDeclaration) =>
  `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;

const createPlace = (stage: HTMLElement): Place => {
  const { left, top } = stage.getBoundingClientRect();
  const { a: scale } = new DOMMatrix(getComputedStyle(stage).transform);
  return (box) =>
    new DOMRect(
      (box.left - left) / scale,
      (box.top - top) / scale,
      box.width / scale,
      box.height / scale,
    );
};

const outline = (box: DOMRect, style: CSSStyleDeclaration): Path2D => {
  const radii = [
    style.borderTopLeftRadius,
    style.borderTopRightRadius,
    style.borderBottomRightRadius,
    style.borderBottomLeftRadius,
  ].map((radius) => parseFloat(radius) * (radius.includes('%') ? box.width / 100 : 1));
  const path = new Path2D();
  path.roundRect(box.x, box.y, box.width, box.height, radii);
  return path;
};

const paintBox = (
  context: CanvasRenderingContext2D,
  box: DOMRect,
  style: CSSStyleDeclaration,
): void => {
  context.fillStyle = style.backgroundColor;
  context.fill(outline(box, style));
  const border = parseFloat(style.borderTopWidth);
  if (style.borderTopStyle === 'none' || !border) return;
  const middle = new DOMRect(
    box.x + border / 2,
    box.y + border / 2,
    box.width - border,
    box.height - border,
  );
  context.strokeStyle = style.borderTopColor;
  context.lineWidth = border;
  context.setLineDash(style.borderTopStyle === 'dashed' ? [3 * border, 3 * border] : []);
  context.stroke(outline(middle, style));
};

const paintImage = (
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  box: DOMRect,
  style: CSSStyleDeclaration,
): void => {
  if (!image.complete || !image.naturalWidth) return;
  const crop = findCoverCrop({ width: image.naturalWidth, height: image.naturalHeight }, box);
  context.clip(outline(box, style));
  context.drawImage(image, ...crop, box.x, box.y, box.width, box.height);
};

const findLines = (node: Text): readonly TextLine[] => {
  const range = document.createRange();
  const lines: TextLine[] = [];
  let start = 0;
  for (const character of node.data) {
    range.setStart(node, start);
    start += character.length;
    range.setEnd(node, start);
    const box = range.getBoundingClientRect();
    const last = lines.at(-1);
    if (!box.width) continue;
    if (last && Math.abs(last.box.top - box.top) < box.height / 2)
      lines[lines.length - 1] = { ...last, text: last.text + character };
    else lines.push({ text: character, box });
  }
  return lines;
};

const paintText = (
  context: CanvasRenderingContext2D,
  node: Text,
  style: CSSStyleDeclaration,
  bottom: number,
  place: Place,
): void => {
  if (!node.data.trim()) return;
  const lines = findLines(node).map(({ text, box }) => ({ text, box: place(box) }));
  const visible = lines.filter(({ box }) => box.top + box.height / 2 < bottom);
  context.font = describeFont(style);
  context.fillStyle = style.color;
  visible.forEach(({ text, box }, index) => {
    const isCutShort = index === visible.length - 1 && visible.length < lines.length;
    const line = isCutShort ? `${text.trimEnd()}…` : text;
    const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } =
      context.measureText(line);
    context.fillText(line, box.left, box.top + (box.height - ascent - descent) / 2 + ascent);
  });
};

const paintLabel = (
  context: CanvasRenderingContext2D,
  label: SVGTextElement,
  style: CSSStyleDeclaration,
): void => {
  const text = label.textContent.trim();
  context.font = describeFont(style);
  context.fillStyle = style.fill;
  if (!label.querySelector('textPath')) {
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, 0, 0);
    return;
  }
  const count = label.getNumberOfChars();
  const skipped = count > text.length ? label.textContent.indexOf(text) : 0;
  text.split('').forEach((character, index) => {
    if (index + skipped >= count) return;
    const { x, y } = label.getStartPositionOfChar(index + skipped);
    context.save();
    context.translate(x, y);
    context.rotate((label.getRotationOfChar(index + skipped) * Math.PI) / 180);
    context.fillText(character, 0, 0);
    context.restore();
  });
};

const readDashes = (dashes: string): readonly number[] =>
  dashes === 'none' ? [] : dashes.split(',').map(parseFloat);

const paintShape = (
  context: CanvasRenderingContext2D,
  path: SVGPathElement,
  style: CSSStyleDeclaration,
): void => {
  const shape = new Path2D(path.getAttribute('d') ?? '');
  if (style.fill !== 'none') {
    context.fillStyle = style.fill;
    context.fill(shape);
  }
  if (style.stroke !== 'none') {
    context.strokeStyle = style.stroke;
    context.lineWidth = parseFloat(style.strokeWidth);
    context.setLineDash(readDashes(style.strokeDasharray));
    context.lineCap = style.strokeLinecap as CanvasLineCap;
    context.lineJoin = 'round';
    context.stroke(shape);
  }
};

const paintDrawing = (context: CanvasRenderingContext2D, element: SVGGraphicsElement): void => {
  const style = getComputedStyle(element);
  if (isHidden(element, style)) return;
  context.save();
  const matrix = element.transform.baseVal.consolidate()?.matrix;
  if (matrix) context.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
  if (element instanceof SVGPathElement) paintShape(context, element, style);
  else if (element instanceof SVGTextElement) paintLabel(context, element, style);
  else paintParts(context, element);
  context.restore();
};

const paintParts = (context: CanvasRenderingContext2D, element: SVGElement): void => {
  for (const child of element.children)
    if (child instanceof SVGGraphicsElement) paintDrawing(context, child);
};

const paintSvg = (context: CanvasRenderingContext2D, svg: SVGSVGElement, box: DOMRect): void => {
  context.save();
  context.translate(box.x, box.y);
  if (svg.hasAttribute('viewBox')) {
    const { x, y, width } = svg.viewBox.baseVal;
    context.scale(box.width / width, box.width / width);
    context.translate(-x, -y);
  }
  paintParts(context, svg);
  context.restore();
};

const paintElement = (
  context: CanvasRenderingContext2D,
  element: HTMLElement,
  place: Place,
): void => {
  const style = getComputedStyle(element);
  if (isHidden(element, style)) return;
  const box = place(element.getBoundingClientRect());
  context.save();
  paintBox(context, box, style);
  if (element instanceof HTMLImageElement) paintImage(context, element, box, style);
  const bottom = style.overflowY === 'visible' ? Infinity : box.bottom;
  for (const node of element.childNodes) {
    if (node instanceof Text) paintText(context, node, style, bottom, place);
    else if (node instanceof HTMLElement) paintElement(context, node, place);
    else if (node instanceof SVGSVGElement)
      paintSvg(context, node, place(node.getBoundingClientRect()));
  }
  context.restore();
};

const paint = (
  context: CanvasRenderingContext2D,
  chart: HTMLElement,
  stage: HTMLElement,
  bounds: Bounds,
): void => {
  const style = getComputedStyle(chart);
  const [width, height] = [bounds.width, bounds.height].map((side) => side + 2 * pictureMargin);
  context.fillStyle = style.backgroundColor;
  context.fillRect(0, 0, width, height);
  context.save();
  context.translate(pictureMargin - bounds.left, pictureMargin - bounds.top);
  paintElement(context, stage, createPlace(stage));
  context.restore();
  context.globalAlpha = 0.6;
  context.fillStyle = style.color;
  context.font = describeFont(style);
  context.textAlign = 'right';
  context.fillText(signature, width - pictureMargin, height - pictureMargin);
};

export const drawPicture = async (
  chart: HTMLElement,
  stage: HTMLElement,
  bounds: Bounds,
): Promise<Blob> => {
  const { width, height, scale } = measurePicture(bounds);
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw pictures');
  context.scale(scale, scale);
  chart.style.colorScheme = 'light';
  paint(context, chart, stage, bounds);
  chart.style.removeProperty('color-scheme');
  return new Promise((resolve, reject) =>
    canvas.toBlob((picture) =>
      picture ? resolve(picture) : reject(new Error('The picture is too large')),
    ),
  );
};
