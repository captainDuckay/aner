import { childrenWithTag, createRecord } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { Bounds, Point, Size } from '../pan-zoom/models';
import {
  highlightTag,
  keyboardStep,
  mostPoints,
  roomAround,
  roundingError,
  shortestLine,
  smallestHighlight,
  smallestView,
  thinnestHighlighter,
  wholePage,
} from './constants';
import { Highlight, HighlightedArea, HighlightedLine, Mark, MarkedLine } from './types';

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

export const isLine = <Marked extends Mark>(
  mark: Marked,
): mark is Extract<Marked, { readonly points: readonly Point[] }> => 'points' in mark;

const roundFinely = (percent: number): number => Math.round(percent * 100) / 100;

export const keepPointOnPage = ({ x, y }: Point): Point => ({
  x: roundFinely(keepWithin(x, 0, wholePage)),
  y: roundFinely(keepWithin(y, 0, wholePage)),
});

export const keepThickness = (percent: number): number =>
  roundFinely(keepWithin(percent, thinnestHighlighter, wholePage));

const keepHighlightOnPage = (highlight: Highlight): Highlight => {
  if (!isLine(highlight)) return keepOnPage(highlight);
  const points = highlight.points.map(keepPointOnPage);
  return highlight.shape === 'highlighter'
    ? { ...highlight, points, thickness: keepThickness(highlight.thickness) }
    : { ...highlight, points };
};

export const boundsOf = (mark: Mark): Bounds => {
  if (!isLine(mark)) return mark;
  const [across, down] = [mark.points.map(({ x }) => x), mark.points.map(({ y }) => y)];
  const [left, top] = [Math.min(...across), Math.min(...down)];
  return { left, top, width: Math.max(...across) - left, height: Math.max(...down) - top };
};

const canBeDrawn = (mark: Mark): boolean => {
  const { width, height } = boundsOf(mark);
  if (!isLine(mark)) return Math.min(width, height) > 0;
  const { length } = mark.points;
  const isWholeLine = mark.shape === 'arrow' ? length === 2 : length >= 2 && length <= mostPoints;
  const isThick =
    mark.shape !== 'highlighter' ||
    (mark.thickness >= thinnestHighlighter && mark.thickness <= wholePage);
  return isWholeLine && isThick && Math.max(width, height) > 0;
};

export const isOnPage = (highlight: Highlight): boolean => {
  const { left, top, width, height } = boundsOf(highlight);
  return (
    Number.isSafeInteger(highlight.page) &&
    highlight.page >= 1 &&
    canBeDrawn(highlight) &&
    canBeDrawn(keepHighlightOnPage(highlight)) &&
    Math.min(left, top) >= 0 &&
    Math.max(left + width, top + height) <= wholePage + roundingError
  );
};

// The words are those of Media Fragments (https://www.w3.org/TR/media-frags/) and of links to a page
// in a PDF, so what is written can be read without Aner: page=205&xywh=percent:12.1,30.4,40,8.5
// Media Fragments has no lines, so they are points in the same manner:
// page=205&points=percent:12.1,30.4,52.1,29.8&shape=arrow
// A highlighter also has how thick it is: &shape=highlighter&thickness=2.4
// A newer version can write more than this, so a line with anything else in it is not understood.
const number = String.raw`\d+(?:\.\d+)?`;
const areaPattern = new RegExp(
  `^(?:page=([1-9]\\d*)&)?xywh=percent:(${number}(?:,${number}){3})(?:&shape=(circle))?$`,
);
const linePattern = new RegExp(
  `^(?:page=([1-9]\\d*)&)?points=percent:(${number},${number}(?:,${number},${number})+)&shape=(?:(underline|arrow)|highlighter&thickness=(${number}))$`,
);

const readArea = (written: string): Highlight | undefined => {
  const [, page = '1', numbers, circle] = areaPattern.exec(written) ?? [];
  if (!numbers) return undefined;
  const [left, top, width, height] = numbers.split(',').map(Number);
  return { page: Number(page), shape: circle ? 'circle' : 'box', left, top, width, height };
};

const readLine = (written: string): Highlight | undefined => {
  const [, page = '1', numbers, shape, thickness] = linePattern.exec(written) ?? [];
  if (!numbers) return undefined;
  const values = numbers.split(',').map(Number);
  const points = values.flatMap((x, index) => (index % 2 === 0 ? { x, y: values[index + 1] } : []));
  const line = { page: Number(page), points };
  return thickness
    ? { ...line, shape: 'highlighter', thickness: Number(thickness) }
    : { ...line, shape: shape === 'arrow' ? 'arrow' : 'underline' };
};

export const readHighlight = (written: string): Highlight | undefined => {
  const highlight = readArea(written.trim()) ?? readLine(written.trim());
  return highlight && isOnPage(highlight) ? highlight : undefined;
};

export const writeHighlight = (wanted: Highlight): string => {
  const highlight = keepHighlightOnPage(wanted);
  const { page, shape } = highlight;
  return [
    page > 1 && `page=${page}`,
    isLine(highlight)
      ? `points=percent:${highlight.points.flatMap(({ x, y }) => [x, y]).join()}`
      : `xywh=percent:${[highlight.left, highlight.top, highlight.width, highlight.height].join()}`,
    shape !== 'box' && `shape=${shape}`,
    shape === 'highlighter' && `thickness=${highlight.thickness}`,
  ]
    .filter(Boolean)
    .join('&');
};

export const readHighlights = (link: GedcomRecord | undefined): readonly Highlight[] =>
  link
    ? childrenWithTag(link, highlightTag).flatMap(({ value }) => readHighlight(value) ?? [])
    : [];

const partsOf = (highlight: Highlight): readonly unknown[] => [
  highlight.page,
  highlight.shape,
  ...(isLine(highlight)
    ? [
        highlight.shape === 'highlighter' && highlight.thickness,
        ...highlight.points.flatMap(({ x, y }) => [x, y]),
      ]
    : [highlight.left, highlight.top, highlight.width, highlight.height]),
];

const isSame = (one: Highlight, other: Highlight): boolean =>
  partsOf(one).join() === partsOf(other).join();

// What this version cannot read was written by a newer one, and stays. So does the line of a
// highlight that is the same as before, with everything that is under it.
export const putHighlights = (
  link: GedcomRecord,
  highlights: readonly Highlight[],
): GedcomRecord => {
  const known = link.children.filter(
    ({ tag, value }) => tag === highlightTag && readHighlight(value),
  );
  const others = link.children.filter((child) => !known.includes(child));
  const lines = highlights.map((highlight) => {
    const index = known.findIndex(({ value }) => {
      const before = readHighlight(value);
      return before && isSame(before, highlight);
    });
    const [line] = index < 0 ? [] : known.splice(index, 1);
    return line ?? createRecord(highlightTag, writeHighlight(highlight));
  });
  return { ...link, children: [...others, ...lines] };
};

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

// Nothing when it is so short that it was a click.
export const isLongEnough = (points: readonly Point[]): boolean => {
  const { width, height } = boundsOf({ shape: 'underline', points });
  return Math.hypot(width, height) >= shortestLine;
};

export const moveLine = <Line extends MarkedLine>(line: Line, by: Point): Line => {
  const { left, top, width, height } = boundsOf(line);
  const x = keepWithin(by.x, -left, wholePage - left - width);
  const y = keepWithin(by.y, -top, wholePage - top - height);
  return {
    ...line,
    points: line.points.map((point) => keepPointOnPage({ x: point.x + x, y: point.y + y })),
  };
};

// Straight up from the line, also when it is tilted, so it keeps its shape.
export const raiseLine = <Line extends MarkedLine>(line: Line, by: number, page: Size): Line => {
  const [start, end] = [line.points[0], line.points[line.points.length - 1]];
  const isLoop = start.x === end.x && start.y === end.y;
  const along = isLoop
    ? { x: 1, y: 0 }
    : { x: (end.x - start.x) * page.width, y: (end.y - start.y) * page.height };
  const length = Math.hypot(along.x, along.y) * (along.x < 0 ? -1 : 1);
  return moveLine(line, {
    x: ((along.y / length) * by * wholePage) / page.width,
    y: ((-along.x / length) * by * wholePage) / page.height,
  });
};

export const isSameLine = (one: MarkedLine, other: MarkedLine): boolean =>
  one.points.length === other.points.length &&
  one.points.every(({ x, y }, index) => x === other.points[index].x && y === other.points[index].y);

// Moving an end inwards makes the line shorter, so the points it passes are left out.
export const movePoint = <Line extends MarkedLine>(line: Line, index: number, to: Point): Line => {
  const last = line.points.length - 1;
  const points = line.points.with(index, keepPointOnPage(to));
  if (index > 0 && index < last) {
    const bent = { ...line, points };
    return canBeDrawn(bent) ? bent : line;
  }
  const [end, other] = [points[index], points[last - index]];
  const isBetween = ({ x, y }: Point): boolean =>
    (x - end.x) * (other.x - end.x) + (y - end.y) * (other.y - end.y) > 0;
  const kept = points.filter((point) => point === end || point === other || isBetween(point));
  return isLongEnough([end, other]) ? { ...line, points: kept } : line;
};

const directions: Readonly<Record<string, Point>> = {
  ArrowLeft: { x: -keyboardStep, y: 0 },
  ArrowRight: { x: keyboardStep, y: 0 },
  ArrowUp: { x: 0, y: -keyboardStep },
  ArrowDown: { x: 0, y: keyboardStep },
};

export const moveWithKey = (
  area: HighlightedArea,
  key: string,
  isResizing: boolean,
): HighlightedArea | undefined => {
  const direction = directions[key];
  if (!direction) return undefined;
  const { left, top, width, height } = area;
  return keepOnPage(
    isResizing
      ? {
          ...area,
          width: Math.min(width + direction.x, wholePage - left),
          height: Math.min(height + direction.y, wholePage - top),
        }
      : { ...area, left: left + direction.x, top: top + direction.y },
  );
};

// Moves one point, or the whole line when no point is given.
export const moveLineWithKey = (
  line: HighlightedLine,
  key: string,
  index: number | undefined,
): HighlightedLine | undefined => {
  const direction = directions[key];
  if (!direction) return undefined;
  if (index === undefined) return moveLine(line, direction);
  const { x, y } = line.points[index];
  return movePoint(line, index, { x: x + direction.x, y: y + direction.y });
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
