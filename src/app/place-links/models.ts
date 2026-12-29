import { YearSpan } from '../life-chapters/models';
import { Point } from '../pan-zoom/models';
import { Parish } from '../place-history/models';
import { LinkKind } from './types';

export interface SoughtPlace {
  readonly name: string;
  readonly country: string | undefined;
  readonly point: Point | undefined;
  readonly span: YearSpan | undefined;
  readonly parish: Pick<Parish, 'name' | 'isTown' | 'page' | 'laterPage'> | undefined;
}

export interface PlaceLink {
  readonly kind: LinkKind;
  readonly title: string;
  readonly source: string;
  readonly url: string;
}
