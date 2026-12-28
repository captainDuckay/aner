import { Point } from '../pan-zoom/models';
import { ChartKind, Orientation } from '../tree-layout/types';

export const chartAnchors: Readonly<Record<ChartKind, Readonly<Record<Orientation, Point>>>> = {
  ancestors: { horizontal: { x: 0.14, y: 0.5 }, vertical: { x: 0.5, y: 0.82 } },
  hourglass: { horizontal: { x: 0.5, y: 0.5 }, vertical: { x: 0.5, y: 0.6 } },
  descendants: { horizontal: { x: 0.14, y: 0.5 }, vertical: { x: 0.5, y: 0.14 } },
};

export const maxGenerations = 20;
