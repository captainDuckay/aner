export const folders: Readonly<Record<string, string>> = {
  audio: 'recordings',
  application: 'documents',
};
export const photoFolder = 'photos';

export const documentType = 'application/pdf';

export const fileTypes: Readonly<Record<string, string>> = {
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
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  flac: 'audio/flac',
  aif: 'audio/aiff',
  aiff: 'audio/aiff',
  amr: 'audio/amr',
  wma: 'audio/x-ms-wma',
  pdf: documentType,
};

export const thumbnailSidePx = 240;
export const publishedSidePx = 2400;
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
export const attachableTypes: readonly string[] = ['audio/*', documentType];

export const unusedForMs = 24 * 60 * 60 * 1000;
