import { Point } from '../pan-zoom/models';

export interface FoundPlace extends Point {
  readonly country: string;
  readonly name: string;
  readonly isRough: boolean;
  readonly isCertain: boolean;
  readonly others: readonly Point[];
}

export interface Area extends Point {
  readonly reach: number;
}

export interface CountryNames {
  readonly towns: ReadonlyMap<string, readonly Area[]>;
  readonly regions: ReadonlyMap<string, readonly Area[]>;
}

export interface PlaceFinder {
  readonly countryOf: (place: string) => string | undefined;
  readonly find: (place: string, homeCountry: string | undefined) => FoundPlace | undefined;
}
