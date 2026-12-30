import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
import { Chapter, YearSpan } from '../life-chapters/models';
import { project } from '../projection/functions';
import { worldWidth } from '../world-map/constants';
import { pictureFolder, placePictures } from './constants';
import { choosePicture, choosePictures, linkToPicture } from './functions';
import previews from './previews.json';
import { PictureData } from './types';

const ribe = [55.328, 8.766] as const;
const varde = [55.62, 8.48] as const;
const bergen = [60.39, 5.32] as const;
const kinsale = [51.71, -8.52] as const;
const leeds = [53.8, -1.55] as const;

const chapterIn = (
  at: readonly [number, number] | undefined,
  country: string | undefined,
  span?: YearSpan,
): Chapter => ({
  key: [at, span?.from].join(' '),
  place: at && {
    key: String(at),
    name: 'Somewhere',
    point: project(at[1], at[0], worldWidth),
    country,
    isRegion: false,
    moments: [],
    personIds: new Set(),
    line: undefined,
    era: 'common',
    firstYear: undefined,
    lastYear: undefined,
  },
  isReturn: false,
  span,
  gap: undefined,
  moments: [],
  events: [],
  facts: undefined,
});
const pictureFor = (chapter: Chapter) => choosePicture(placePictures, chapter, new Set());

describe('choosePicture', () => {
  it('shows the town itself, as close to the years as there is', () => {
    expect(pictureFor(chapterIn(ribe, 'DK', { from: 1810, to: 1840 }))?.id).toBe('ribeCathedral');
    expect(pictureFor(chapterIn(ribe, 'DK', { from: 1880, to: 1899 }))?.id).toBe('ribeWinter');
    expect(pictureFor(chapterIn(ribe, 'DK', { from: 1905, to: 1930 }))?.id).toBe('ribeWest');
  });

  it('shows the land around a place without a picture of its own', () => {
    expect(pictureFor(chapterIn(varde, 'DK', { from: 1898, to: 1921 }))?.id).toBe('heathIdyll');
  });

  it('would rather be too early than too late', () => {
    expect(pictureFor(chapterIn(kinsale, 'IE', { from: 1890, to: 1915 }))?.id).toBe('corkHarbour');
    expect(pictureFor(chapterIn(kinsale, 'IE', { from: 1901, to: 1979 }))?.id).toBe('corkParade');
  });

  it('would rather show the town in another time than the country', () => {
    expect(pictureFor(chapterIn(bergen, 'NO', { from: 1936, to: 2009 }))?.id).toBe('bergenHarbour');
  });

  it('knows only the country of a region', () => {
    const chapter = chapterIn(ribe, 'DK', { from: 1880, to: 1899 });
    const region = { ...chapter, place: chapter.place && { ...chapter.place, isRegion: true } };
    expect(pictureFor(region)?.countries).toBe('DK');
  });

  it('shows the sky when nobody knows where it was', () => {
    expect(pictureFor(chapterIn(undefined, undefined, { from: 1850, to: 1860 }))?.id).toBe(
      'clouds',
    );
  });
});

describe('choosePictures', () => {
  it('does not show the same picture twice when there is another', () => {
    const [first, second] = choosePictures(placePictures, [
      chapterIn(leeds, 'GB', { from: 1880, to: 1895 }),
      chapterIn(leeds, 'GB', { from: 1895, to: 1900 }),
    ]);
    expect(first?.id).not.toBe(second?.id);
    expect([first?.at, second?.at]).toEqual([leeds, leeds]);
  });
});

describe('placePictures', () => {
  const ids = placePictures.map(({ id }) => id);

  it.each([
    ['small', 2_000_000],
    ['large', 10_000_000],
  ])('has a %s picture for each of them, and no other', (size, mostBytes) => {
    const file = readFileSync(`public/${pictureFolder}/${size}.json`, 'utf8');
    const data = JSON.parse(file) as PictureData;
    expect(Object.keys(data)).toEqual(ids);
    expect(file.length).toBeLessThan(mostBytes);
    for (const id of ids)
      expect(Buffer.from(data[id], 'base64').subarray(4, 12).toString(), id).toBe('ftypavif');
  });

  it('has a tiny preview for each of them', () => {
    expect(Object.keys(previews)).toEqual(ids);
    expect(JSON.stringify(previews).length).toBeLessThan(120_000);
  });

  it('leads to where each picture is from', () => {
    const links = placePictures.map(linkToPicture);
    expect(links).toContain('https://open.smk.dk/artwork/image/KMS1451');
    expect(links).toContain(
      'https://commons.wikimedia.org/wiki/File:Hans_Gude--Fra_Vossevangen--1860.jpg',
    );
    expect(new Set(links).size).toBe(placePictures.length);
  });
});
