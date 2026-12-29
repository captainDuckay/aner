import { FamilyPlace } from '../family-places/models';
import { Point } from '../pan-zoom/models';
import {
  labelGapPx,
  labelHeightPx,
  labelStepsPerDoubling,
  largestRadiusPx,
  letterWidthPx,
  nameSides,
  smallestRadiusPx,
} from './constants';
import { Marker } from './models';
import { NameSide } from './types';

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export const listMarkers = (places: readonly FamilyPlace[]): readonly Marker[] =>
  places.flatMap((place) =>
    place.point
      ? [
          {
            place,
            point: place.point,
            radius: Math.min(
              smallestRadiusPx + 2 * Math.sqrt(place.personIds.size - 1),
              largestRadiusPx,
            ),
          },
        ]
      : [],
  );

export const drawJourney = (points: readonly Point[]): string =>
  points.length > 1 ? `M${points.map(({ x, y }) => `${x} ${y}`).join('L')}` : '';

export const roundScale = (scale: number): number =>
  2 ** (Math.round(Math.log2(scale) * labelStepsPerDoubling) / labelStepsPerDoubling);

const overlaps = (one: Box, other: Box): boolean =>
  one.left < other.right &&
  one.right > other.left &&
  one.top < other.bottom &&
  one.bottom > other.top;

const boxAround = ({ x, y }: Point, radius: number): Box => ({
  left: x - radius,
  right: x + radius,
  top: y - radius,
  bottom: y + radius,
});

const nameBox = ({ x, y }: Point, radius: number, name: string, side: NameSide): Box => {
  const near = radius + labelGapPx;
  const far = near + name.length * letterWidthPx;
  return {
    left: side === 'right' ? x + near : x - far,
    right: side === 'right' ? x + far : x - near,
    top: y - labelHeightPx / 2,
    bottom: y + labelHeightPx / 2,
  };
};

// Names go to the right of a dot, or to the left when something is in the way there.
export const findRoomForNames = (
  markers: readonly Marker[],
  scale: number,
): ReadonlyMap<string, NameSide> => {
  const dots = markers.map(({ point, radius }) =>
    boxAround({ x: point.x * scale, y: point.y * scale }, radius),
  );
  const names: Box[] = [];
  const sides = new Map<string, NameSide>();
  for (const [index, { place, point, radius }] of markers.entries()) {
    const centre = { x: point.x * scale, y: point.y * scale };
    const room = nameSides
      .map((side) => ({ side, box: nameBox(centre, radius, place.name, side) }))
      .find(
        ({ box }) =>
          !names.some((name) => overlaps(name, box)) &&
          !dots.some((dot, position) => position !== index && overlaps(dot, box)),
      );
    if (!room) continue;
    names.push(room.box);
    sides.set(place.key, room.side);
  }
  return sides;
};
