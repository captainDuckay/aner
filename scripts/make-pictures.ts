import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { promisify } from 'node:util';
import { picturePages, pictureFolder, placePictures } from '../src/app/place-pictures/constants.ts';
import type { PlacePicture } from '../src/app/place-pictures/models.ts';
import { download, downloads, save } from './downloads.ts';

interface Artwork {
  readonly items: readonly {
    readonly image_iiif_id?: string;
    readonly image_native?: string;
  }[];
}

const run = promisify(execFile);
const output = join(import.meta.dirname, '../public', pictureFolder);
// Commons keeps pictures ready in a few widths, and sends the whole original for any other.
const downloadWidth = 1280;
const width = 1100;
const largestBytes = 15_000;
const bestQuality = 42;
const worstQuality = 62;
const packedTogether = 4;
const pauseMs = 1000;

const addressIn: Record<
  keyof typeof picturePages,
  (picture: PlacePicture) => string | Promise<string>
> = {
  smk: async ({ id, file }) => {
    const answer = await download(
      `picture-${id}.json`,
      `https://api.smk.dk/api/v1/art?object_number=${file}`,
    );
    const [artwork] = (JSON.parse(readFileSync(answer, 'utf8')) as Artwork).items;
    const { image_iiif_id: image, image_native: original = '' } = artwork ?? {};
    return image ? `${image}/full/${downloadWidth},/0/default.jpg` : original;
  },
  commons: ({ file }) =>
    `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${downloadWidth}`,
};

const fetchOriginal = async (picture: PlacePicture): Promise<string> => {
  const name = `picture-${picture.id}`;
  if (!existsSync(join(downloads, name))) await pause(pauseMs);
  return download(name, await addressIn[picture.site](picture));
};

// The pictures are pale and behind text, so they can be packed harder than a picture to look at.
const pack = async (
  original: string,
  picture: PlacePicture,
  quality = bestQuality,
): Promise<Buffer> => {
  const file = join(downloads, `picture-${picture.id}.avif`);
  const kept = 1 - 2 * (picture.trim ?? 0);
  const filters = `crop=iw*${kept}:ih*${kept},scale=${width}:-2`;
  const encoder = `-c:v libsvtav1 -preset 4 -crf ${quality}`.split(' ');
  await run(
    'ffmpeg',
    `-y -v error -i ${original} -vf ${filters} -frames:v 1`.split(' ').concat(encoder, file),
  );
  const packed = readFileSync(file);
  return packed.length <= largestBytes || quality >= worstQuality
    ? packed
    : pack(original, picture, quality + 4);
};

const originals: string[] = [];
for (const picture of placePictures) originals.push(await fetchOriginal(picture));

const pictures: Record<string, string> = {};
for (let first = 0; first < placePictures.length; first += packedTogether) {
  const together = placePictures.slice(first, first + packedTogether);
  const packed = await Promise.all(
    together.map((picture, index) => pack(originals[first + index]!, picture)),
  );
  for (const [index, { id }] of together.entries())
    pictures[id] = packed[index]!.toString('base64');
}

mkdirSync(output, { recursive: true });
save(join(output, 'pictures.json'), JSON.stringify(pictures));
