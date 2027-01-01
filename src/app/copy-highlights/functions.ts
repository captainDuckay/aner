import { childrenWithTag, createRecord } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { Bounds, Point } from '../pan-zoom/models';
import {
  highlightTag,
  keyboardStep,
  roomAround,
  roundingError,
  smallestHighlight,
  smallestView,
  wholePage,
} from './constants';
import { Highlight } from './models';

const round = (percent: number): number => Math.round(percent * 10) / 10;

const keepWithin = (value: number, smallest: number, largest: number): number =>
  Math.min(Math.max(value, smallest), largest);

const keepOnPage = <Box extends Bounds>(box: Box): Box => {
  const width = round(keepWithin(box.width, smallestHighlight.width, wholePage));
  const height = round(keepWithin(box.height, smallestHighlight.height, wholePage));
  return {
    ...box,
    left: round(keepWithin(box.left, 0, wholePage - width)),
    top: round(keepWithin(box.top, 0, wholePage - height)),
    width,
    height,
  };
};

export const isOnPage = ({ page, left, top, width, height }: Highlight): boolean =>
  Number.isInteger(page) &&
  page >= 1 &&
  Math.min(left, top) >= 0 &&
  Math.min(width, height) > 0 &&
  Math.max(left + width, top + height) <= wholePage + roundingError;

// The words are those of Media Fragments (https://www.w3.org/TR/media-frags/) and of links to a page
// in a PDF, so what is written can be read without Aner: page=205&xywh=percent:12.1,30.4,40,8.5
export const readHighlight = (written: string): Highlight | undefined => {
  const parts = new URLSearchParams(written.trim());
  const page = Number(parts.get('page') ?? 1);
  const [, numbers = ''] = /^percent:([\d.]+(?:,[\d.]+){3})$/.exec(parts.get('xywh') ?? '') ?? [];
  const [left, top, width, height] = numbers.split(',').map(Number);
  const shape = parts.get('shape') === 'circle' ? 'circle' : 'box';
  const highlight: Highlight = { page, shape, left, top, width, height };
  return numbers && isOnPage(highlight) ? highlight : undefined;
};

export const writeHighlight = (highlight: Highlight): string => {
  const { page, shape, left, top, width, height } = keepOnPage(highlight);
  return [
    page > 1 && `page=${page}`,
    `xywh=percent:${[left, top, width, height].join()}`,
    shape === 'circle' && 'shape=circle',
  ]
    .filter(Boolean)
    .join('&');
};

export const readHighlights = (link: GedcomRecord | undefined): readonly Highlight[] =>
  link
    ? childrenWithTag(link, highlightTag).flatMap(({ value }) => readHighlight(value) ?? [])
    : [];

// What this version cannot read was written by a newer one, and stays.
export const putHighlights = (
  link: GedcomRecord,
  highlights: readonly Highlight[],
): GedcomRecord => ({
  ...link,
  children: [
    ...link.children.filter(({ tag, value }) => tag !== highlightTag || !readHighlight(value)),
    ...highlights.map((highlight) => createRecord(highlightTag, writeHighlight(highlight))),
  ],
});

// Nothing when it is so small that it was a click, and not meant as a highlight.
export const boxBetween = (start: Point, end: Point): Bounds | undefined => {
  const [left, right] = [start.x, end.x]
    .map((x) => keepWithin(x, 0, wholePage))
    .toSorted((one, other) => one - other);
  const [top, bottom] = [start.y, end.y]
    .map((y) => keepWithin(y, 0, wholePage))
    .toSorted((one, other) => one - other);
  const [width, height] = [right - left, bottom - top];
  return width < smallestHighlight.width || height < smallestHighlight.height
    ? undefined
    : keepOnPage({ left, top, width, height });
};

const directions: Readonly<Record<string, Point>> = {
  ArrowLeft: { x: -keyboardStep, y: 0 },
  ArrowRight: { x: keyboardStep, y: 0 },
  ArrowUp: { x: 0, y: -keyboardStep },
  ArrowDown: { x: 0, y: keyboardStep },
};

export const moveWithKey = (
  highlight: Highlight,
  key: string,
  isResizing: boolean,
): Highlight | undefined => {
  const direction = directions[key];
  if (!direction) return undefined;
  const { left, top, width, height } = highlight;
  return keepOnPage(
    isResizing
      ? {
          ...highlight,
          width: Math.min(width + direction.x, wholePage - left),
          height: Math.min(height + direction.y, wholePage - top),
        }
      : { ...highlight, left: left + direction.x, top: top + direction.y },
  );
};

export const viewAround = ({ left, top, width, height }: Bounds): Bounds => {
  const view = {
    width: Math.min(Math.max(width * roomAround, smallestView.width), wholePage),
    height: Math.min(Math.max(height * roomAround, smallestView.height), wholePage),
  };
  return {
    ...view,
    left: keepWithin(left + (width - view.width) / 2, 0, wholePage - view.width),
    top: keepWithin(top + (height - view.height) / 2, 0, wholePage - view.height),
  };
};
