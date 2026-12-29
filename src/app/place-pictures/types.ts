import type english from '../../translations/pictures/en.json';
import type { picturePages } from './constants';

export type PictureTitles = typeof english;
export type PictureId = keyof PictureTitles;
export type PictureSite = keyof typeof picturePages;
export type PictureData = Readonly<Record<PictureId, string>>;
