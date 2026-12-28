export const photoFolder = 'photos';

export const pictureTypes: Readonly<Record<string, string>> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  heic: 'image/heic',
};

export const thumbnailSidePx = 240;
export const thumbnailType = 'image/jpeg';
export const thumbnailQuality = 0.82;
export const thumbnailPaper = '#ffffff';

export const addableTypes: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
];

export const unusedForMs = 24 * 60 * 60 * 1000;
