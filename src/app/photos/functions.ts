import { Crop, Media, Person } from '../family-tree/models';
import { childrenWithTag } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { translate } from '../language/functions';
import { Size } from '../pan-zoom/models';
import {
  documentType,
  fileTypes,
  folders,
  photoFolder,
  publishedSidePx,
  thumbnailPaper,
  thumbnailQuality,
  thumbnailSidePx,
  thumbnailType,
} from './constants';

export const decodePath = (path: string): string => {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
};

const toPath = (file: string): string =>
  decodePath(isOnline(file) ? file.replace(/[?#].*$/, '') : file)
    .replaceAll('\\', '/')
    .replace(/^file:\/+/i, '')
    .normalize('NFC');

export const isOnline = (file: string): boolean => /^https?:\/\//i.test(file);

export const baseNameOf = (file: string): string => toPath(file).split('/').at(-1) ?? '';

const extensionOf = (file: string): string =>
  /\.(\w+)$/.exec(baseNameOf(file))?.[1].toLowerCase() ?? '';

export const typeOf = (file: string, format = ''): string =>
  fileTypes[extensionOf(file)] ??
  fileTypes[format.toLowerCase()] ??
  (format.includes('/') ? format : '');

export const isPicture = ({ file, format }: Pick<Media, 'file' | 'format'>): boolean =>
  typeOf(file, format).startsWith('image/');

export const isRecording = ({ file, format }: Pick<Media, 'file' | 'format'>): boolean =>
  typeOf(file, format).startsWith('audio/');

export const canBeViewed = (media: Pick<Media, 'file' | 'format'>): boolean =>
  isPicture(media) || typeOf(media.file, media.format) === documentType;

export const canBeKept = (media: Media): boolean => canBeViewed(media) || isRecording(media);

const comparedAtOnce = 4 * 1024 * 1024;

export const haveSameContent = async (one: Blob, other: Blob): Promise<boolean> => {
  if (one.size !== other.size) return false;
  for (let start = 0; start < one.size; start += comparedAtOnce) {
    const [part, otherPart] = await Promise.all(
      [one, other].map(async (file) => {
        const content = file.slice(start, start + comparedAtOnce);
        return new Uint8Array(await content.arrayBuffer());
      }),
    );
    if (part.some((byte, index) => byte !== otherPart[index])) return false;
  }
  return true;
};

export const describeKind = (file: Pick<Media, 'file' | 'format'>): string => {
  if (isRecording(file)) return translate('common.recording');
  return translate(isPicture(file) ? 'common.photo' : 'common.document');
};

export const countFiles = (files: readonly Pick<Media, 'file' | 'format'>[]): string =>
  translate(files.every(isPicture) ? 'counts.photos' : 'counts.files', { count: files.length });

export const countMissing = (files: readonly Pick<Media, 'file' | 'format'>[]): string =>
  translate(files.every(isPicture) ? 'counts.missingPhotos' : 'counts.missingFiles', {
    count: files.length,
  });

export const findPortrait = (
  person: Person,
  isStored: (file: string) => boolean,
): Media | undefined => {
  const pictures = person.media.filter(
    (media) => media.ownerId === person.id && isPicture(media) && isStored(media.file),
  );
  return pictures.find(({ isPreferred }) => isPreferred) ?? pictures[0];
};

export const listFiles = (records: GedcomRecords): readonly string[] =>
  records.flatMap((record) => [
    ...(record.tag === 'OBJE' ? childrenWithTag(record, 'FILE') : []).map(({ value }) =>
      value.trim(),
    ),
    ...listFiles(record.children),
  ]);

export const withoutExtension = (name: string): string => name.replace(/\.\w{2,5}$/, '');

const spelledOut: Readonly<Record<string, string>> = { æ: 'ae', ø: 'oe', å: 'aa', ß: 'ss' };

const simplify = (name: string): string =>
  name
    .replace(/[æøåß]/gi, (letter) => {
      const plain = spelledOut[letter.toLowerCase()];
      return letter === letter.toLowerCase() ? plain : plain[0].toUpperCase() + plain.slice(1);
    })
    .normalize('NFD')
    .replace(/[^\w.-]+/g, '-')
    .replace(/-*([.-])-*/g, '$1')
    .replace(/^[.-]+|[.-]+$/g, '');

export const nameNewFile = (fileName: string, taken: ReadonlySet<string>): string => {
  const name = baseNameOf(fileName);
  const extension = extensionOf(name);
  const folder = folders[typeOf(name).split('/')[0]] ?? photoFolder;
  const stem = simplify(withoutExtension(name)) || folder.slice(0, -1);
  const nameWith = (suffix: string) =>
    `${folder}/${stem}${suffix}${extension ? `.${extension}` : ''}`;
  let [name_, count] = [nameWith(''), 1];
  while (taken.has(name_)) name_ = nameWith(`-${++count}`);
  return name_;
};

const lowerCase = (path: string): string => path.toLowerCase();

const endsAt = (path: string, ending: string): boolean =>
  path === ending || path.endsWith(`/${ending}`);

const groupBy = (
  paths: readonly string[],
  nameOf: (path: string) => string,
): ReadonlyMap<string, readonly string[]> => {
  const groups = new Map<string, string[]>();
  for (const path of paths) {
    const name = nameOf(path);
    groups.set(name, [...(groups.get(name) ?? []), path]);
  }
  return groups;
};

// Programs write the place a photo had on one computer, so the folders rarely match exactly.
// Websites give photos new names, and keep the old one as the title.
export const matchFiles = (
  wanted: readonly Pick<Media, 'file' | 'title'>[],
  available: readonly string[],
): ReadonlyMap<string, string> => {
  const nameOf = (path: string) => lowerCase(baseNameOf(path));
  const byName = groupBy(available, nameOf);
  const byStem = groupBy(available, (path) => withoutExtension(nameOf(path)));
  return new Map(
    wanted.flatMap(({ file, title }) => {
      const stem = withoutExtension(lowerCase(title));
      const byTitle = stem ? byStem.get(stem) : undefined;
      const candidates = byName.get(nameOf(file)) ?? byTitle ?? [];
      const target = lowerCase(toPath(file));
      const best =
        candidates.find((path) => {
          const found = lowerCase(toPath(path));
          return endsAt(target, found) || endsAt(found, target);
        }) ?? candidates[0];
      return best === undefined ? [] : [[file, best] as const];
    }),
  );
};

const cutWithin = ({ left, top, width, height }: Crop, { width: right, height: bottom }: Size) => {
  const [x, y] = [Math.min(left, right - 1), Math.min(top, bottom - 1)];
  return {
    left: x,
    top: y,
    width: Math.min(width, right - x),
    height: Math.min(height, bottom - y),
  };
};

export const describeCrop = (crop: Crop | undefined): string =>
  crop ? Object.values(crop).join() : '';

export const thumbnailName = (file: string, crop: string): string => `${file}|${crop}`;

const drawPart = (
  bitmap: ImageBitmap,
  { left, top, width, height }: Crop,
  scale: number,
): Promise<Blob> => {
  const canvas = new OffscreenCanvas(Math.ceil(width * scale), Math.ceil(height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot make small pictures');
  context.imageSmoothingQuality = 'high';
  context.fillStyle = thumbnailPaper;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, left, top, width, height, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.convertToBlob({ type: thumbnailType, quality: thumbnailQuality });
};

const allOf = ({ width, height }: Size): Crop => ({ left: 0, top: 0, width, height });

export const createThumbnail = async (content: Blob, crop: Crop | undefined): Promise<Blob> => {
  const bitmap = await createImageBitmap(content);
  const part = crop ? cutWithin(crop, bitmap) : allOf(bitmap);
  return drawPart(bitmap, part, Math.min(1, thumbnailSidePx / Math.min(part.width, part.height)));
};

// Drawing a photo again leaves out what the camera wrote in it, such as where it was taken.
export const redrawPhoto = async (content: Blob): Promise<Blob> => {
  const bitmap = await createImageBitmap(content);
  const longestSide = Math.max(bitmap.width, bitmap.height);
  return drawPart(bitmap, allOf(bitmap), Math.min(1, publishedSidePx / longestSide));
};
