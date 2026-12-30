import { chromium } from '@playwright/test';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { promisify } from 'node:util';
import { picturePages, pictureFolder, placePictures } from '../src/app/place-pictures/constants.ts';
import type { PlacePicture } from '../src/app/place-pictures/models.ts';
import { download, downloads, save } from './downloads.ts';
import { toWebp } from './webp.ts';

interface Artwork {
  readonly items: readonly {
    readonly image_iiif_id?: string;
    readonly image_native?: string;
    readonly image_width?: number;
  }[];
}

const run = promisify(execFile);
const app = join(import.meta.dirname, '../src/app/place-pictures');
const output = join(import.meta.dirname, '../public', pictureFolder);
// Commons keeps pictures ready in a few widths, and sends the whole original for any other.
const downloadWidth = 3840;
// The pictures are pale and behind text, so they can be packed harder than a picture to look at.
// A small original is enlarged first, because packing it at its own size costs most of its detail.
const quality = 50;
const widths = { small: 1100, large: 2560 };
const previewWidth = 16;
const packedTogether = 4;
const pauseMs = 3000;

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
    const { image_iiif_id: image, image_native: original = '', image_width = 0 } = artwork ?? {};
    return image
      ? `${image}/full/${Math.min(downloadWidth, image_width)},/0/default.jpg`
      : original;
  },
  commons: ({ file }) =>
    `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${downloadWidth}`,
};

const fetchOriginal = async (picture: PlacePicture): Promise<string> => {
  const name = `picture-${picture.id}-${downloadWidth}`;
  if (!existsSync(join(downloads, name))) await pause(pauseMs);
  return download(name, await addressIn[picture.site](picture));
};

const pack = async (
  original: string,
  { trim = 0 }: PlacePicture,
  width: number,
): Promise<Buffer> => {
  const file = `${original}-${width}.avif`;
  const kept = 1 - 2 * trim;
  const filters = `crop=iw*${kept}:ih*${kept},scale=${width}:-2:flags=lanczos`;
  const encoder = `-c:v libsvtav1 -preset 4 -crf ${quality}`.split(' ');
  await run(
    'ffmpeg',
    `-y -v error -i ${original} -vf ${filters} -frames:v 1`.split(' ').concat(encoder, file),
  );
  return readFileSync(file);
};

const originals: string[] = [];
for (const picture of placePictures) originals.push(await fetchOriginal(picture));

const packAll = async (width: number): Promise<Record<string, Buffer>> => {
  const pictures: Record<string, Buffer> = {};
  for (let first = 0; first < placePictures.length; first += packedTogether) {
    const together = placePictures.slice(first, first + packedTogether);
    const packed = await Promise.all(
      together.map((picture, index) => pack(originals[first + index]!, picture, width)),
    );
    for (const [index, { id }] of together.entries()) pictures[id] = packed[index]!;
  }
  return pictures;
};

const savePictures = (file: string, pictures: Record<string, Buffer>): void =>
  save(
    file,
    JSON.stringify(
      Object.fromEntries(
        Object.entries(pictures).map(([id, picture]) => [id, picture.toString('base64')]),
      ),
    ),
  );

mkdirSync(output, { recursive: true });
const small = await packAll(widths.small);
savePictures(join(output, 'small.json'), small);
savePictures(join(output, 'large.json'), await packAll(widths.large));

const browser = await chromium.launch();
const page = await browser.newPage();
const previews: Record<string, Buffer> = {};
for (const [id, picture] of Object.entries(small))
  previews[id] = await toWebp(page, picture, previewWidth);
await browser.close();
savePictures(join(app, 'previews.json'), previews);
