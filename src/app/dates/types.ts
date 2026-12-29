export type DateSpan = readonly [earliest: number, latest: number];

// The common era, or the one of Star Wars, which counts from the Battle of Yavin.
export type Era = 'common' | 'galactic';

export type DateForm = 'day' | 'month' | 'year' | 'qualified' | 'between' | 'phrase';
