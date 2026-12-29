import { PictureId, PictureSite } from './types';

export interface PlacePicture {
  readonly id: PictureId;
  readonly by?: string;
  readonly year: number;
  readonly site: PictureSite;
  readonly file: string;
  readonly at?: readonly [latitude: number, longitude: number];
  readonly reachKm?: number;
  readonly countries?: string;
  readonly trim?: number;
}
