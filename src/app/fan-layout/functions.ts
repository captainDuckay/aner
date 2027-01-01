import { hasUncertainParents, parentsOf } from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import { lineOf } from '../kinship/functions';
import { Point } from '../pan-zoom/models';
import {
  arcRingWidth,
  arcTextGenerations,
  averageGlyphWidth,
  centreRadius,
  fanAngle,
  fanPadding,
  lineHeight,
  maxFontSize,
  minFontSize,
  mostFontShrink,
  radialRingWidth,
  readableFontSize,
  roomyFontSize,
  roundingSlack,
} from './constants';
import { Fan, FanLabel, FanSegment } from './models';

interface Sector {
  readonly generation: number;
  readonly startAngle: number;
  readonly endAngle: number;
}

interface LabelLine {
  readonly text: string;
  readonly isStrong: boolean;
}

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

const positionAt = (radius: number, angle: number): Point => ({
  x: radius * Math.sin(toRadians(angle)),
  y: -radius * Math.cos(toRadians(angle)),
});

const pointAt = (radius: number, angle: number): string => {
  const { x, y } = positionAt(radius, angle);
  return `${x.toFixed(2)} ${y.toFixed(2)}`;
};

export const ringRadius = (generation: number): number =>
  centreRadius +
  Math.min(generation, arcTextGenerations) * arcRingWidth +
  Math.max(generation - arcTextGenerations, 0) * radialRingWidth;

export const sectorOf = (path: string): Sector => {
  const generation = path.length;
  const position = path.split('').reduce((index, step) => index * 2 + (step === 'm' ? 1 : 0), 0);
  const angle = fanAngle / 2 ** generation;
  const startAngle = -fanAngle / 2 + position * angle;
  return { generation, startAngle, endAngle: startAngle + angle };
};

const drawArc = (radius: number, from: number, to: number): string =>
  `M${pointAt(radius, from)} A${radius} ${radius} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${to > from ? 1 : 0} ${pointAt(radius, to)}`;

const drawSector = ({ generation, startAngle, endAngle }: Sector): string => {
  const [inner, outer] = [ringRadius(generation - 1), ringRadius(generation)];
  const innerArc = drawArc(inner, endAngle, startAngle).slice(1);
  return `${drawArc(outer, startAngle, endAngle)} L${innerArc} Z`;
};

export const shorten = (text: string, room: number, fontSize: number): string => {
  const maxLength = Math.floor(room / (fontSize * averageGlyphWidth) + roundingSlack);
  if (text.length <= maxLength) return text;
  return maxLength < 3 ? '' : `${text.slice(0, maxLength - 1).trimEnd()}…`;
};

const fitFontSize = (text: string, room: number, fullSize: number): number => {
  const fittingSize = room / (text.length * averageGlyphWidth);
  return Math.min(fullSize, Math.max(fittingSize, fullSize * mostFontShrink));
};

const labelLines = (person: Person): readonly LabelLine[] =>
  [
    { text: person.givenName, isStrong: true },
    { text: person.surname, isStrong: true },
    { text: person.lifespan, isStrong: false },
  ].filter(({ text }) => text);

const labelArc = (
  person: Person,
  { generation, startAngle, endAngle }: Sector,
): readonly FanLabel[] => {
  const lines = labelLines(person);
  const middle = ringRadius(generation) - arcRingWidth / 2;
  return lines.map(({ text, isStrong }, index) => {
    const radius = middle + ((lines.length - 1) / 2 - index) * maxFontSize * lineHeight - 4;
    const room = radius * toRadians(endAngle - startAngle) - 14;
    const fontSize = fitFontSize(text, room, maxFontSize);
    return {
      text: shorten(text, room, fontSize),
      fontSize,
      isStrong,
      arc: drawArc(radius, startAngle, endAngle),
      transform: undefined,
    };
  });
};

const chooseLines = (
  person: Person,
  fontSizeFor: (lineCount: number) => number,
): readonly LabelLine[] => {
  const spacious = labelLines(person);
  if (fontSizeFor(spacious.length) >= roomyFontSize) return spacious;
  if (fontSizeFor(2) >= readableFontSize) {
    return [
      { text: person.name, isStrong: true },
      { text: person.lifespan, isStrong: false },
    ];
  }
  return [{ text: `${person.name}  ${person.lifespan}`, isStrong: true }];
};

const labelRadius = (
  person: Person,
  { generation, startAngle, endAngle }: Sector,
): readonly FanLabel[] => {
  const angle = (startAngle + endAngle) / 2;
  const [inner, outer] = [ringRadius(generation - 1), ringRadius(generation)];
  const thickness = inner * toRadians(endAngle - startAngle);
  const fontSizeFor = (lineCount: number): number =>
    Math.min(maxFontSize, (thickness * 0.9) / (lineCount * lineHeight));
  const lines = chooseLines(person, fontSizeFor);
  const fullSize = fontSizeFor(lines.length);
  if (fullSize < minFontSize) return [];

  const room = outer - inner - 12;
  const middle = (inner + outer) / 2;
  const turn = angle < 0 ? 90 : -90;
  return lines.map(({ text, isStrong }, index) => {
    const fontSize = fitFontSize(text, room, fullSize);
    const offset = (index - (lines.length - 1) / 2) * fullSize * lineHeight;
    return {
      text: shorten(text, room, fontSize),
      fontSize,
      isStrong,
      arc: undefined,
      transform: `rotate(${angle}) translate(0 ${-middle}) rotate(${turn}) translate(0 ${offset})`,
    };
  });
};

// The mark comes first, because a long name is cut short at the end.
const markUncertain = (person: Person): Person => ({
  ...person,
  name: `? ${person.name}`,
  givenName: `? ${person.givenName}`.trim(),
});

const collectSegments = (
  tree: FamilyTree,
  person: Person,
  maxGeneration: number,
  path = '',
  seen: readonly string[] = [],
): readonly FanSegment[] => {
  if (path.length >= maxGeneration || seen.includes(person.id)) return [];
  const { father, mother } = parentsOf(tree, person);
  if (!father && !mother) return [];
  const isUncertain = hasUncertainParents(person);
  return [
    { parent: father, step: 'f' },
    { parent: mother, step: 'm' },
  ].flatMap(({ parent, step }) => {
    const parentPath = path + step;
    const sector = sectorOf(parentPath);
    const label = sector.generation <= arcTextGenerations ? labelArc : labelRadius;
    const segment: FanSegment = {
      key: parentPath,
      person: parent,
      line: lineOf(parentPath),
      isUncertain: isUncertain && parent !== undefined,
      generation: sector.generation,
      shape: drawSector(sector),
      centre: positionAt(
        (ringRadius(sector.generation - 1) + ringRadius(sector.generation)) / 2,
        (sector.startAngle + sector.endAngle) / 2,
      ),
      labels: parent ? label(isUncertain ? markUncertain(parent) : parent, sector) : [],
    };
    const further = parent
      ? collectSegments(tree, parent, maxGeneration, parentPath, [...seen, person.id])
      : [];
    return [segment, ...further];
  });
};

const cornersOf = (path: string): readonly Point[] => {
  const { generation, startAngle, endAngle } = sectorOf(path);
  const radius = ringRadius(generation);
  return [startAngle, (startAngle + endAngle) / 2, endAngle].map((angle) =>
    positionAt(radius, angle),
  );
};

export const drawFan = (tree: FamilyTree, start: Person, maxGeneration: number): Fan => {
  const segments = collectSegments(tree, start, maxGeneration);
  const corners = segments.flatMap(({ key }) => cornersOf(key));
  const [xs, ys] = [corners.map(({ x }) => x), corners.map(({ y }) => y)];
  const left = Math.min(-centreRadius, ...xs) - fanPadding;
  const top = Math.min(-centreRadius, ...ys) - fanPadding;
  const right = Math.max(centreRadius, ...xs) + fanPadding;
  const bottom = Math.max(centreRadius, ...ys) + fanPadding;
  return { segments, bounds: { left, top, width: right - left, height: bottom - top } };
};
