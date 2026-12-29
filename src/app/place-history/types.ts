import type { sights, workKinds } from './constants';

export type WorkKind = (typeof workKinds)[number];
export type Sight = (typeof sights)[number];
export type YearCount = readonly [year: number, count: number];
export type Herd = readonly [
  year: number,
  horses: number,
  cattle: number,
  sheep: number,
  pigs: number,
];
