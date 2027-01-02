import { describe, expect, it } from 'vite-plus/test';
import { parseRecords, readGedcom, writeGedcom } from '../gedcom/functions';
import { checksumOf, readZip } from '../zip/functions';
import { packTree, unpackTree } from './functions';

const now = new Date(2026, 0, 31);
const photo = async (file: string, text: string) => {
  const content = new Blob([text]);
  return { file, content, checksum: await checksumOf(content) };
};
const recordsWith = (version: string, files: readonly string[]) =>
  parseRecords(
    [
      `0 HEAD\n1 GEDC\n2 VERS ${version}`,
      '0 @I1@ INDI\n1 NAME Karen //',
      ...files.map((file) => `1 OBJE\n2 FILE ${file}`),
      '0 TRLR',
    ].join('\n'),
  );
const namesIn = async (zip: Blob) => (await readZip(zip)).map(({ name }) => name);

describe('a tree packed with its photos', () => {
  it('gets back exactly what was packed', async () => {
    const records = recordsWith('5.5.1', ['photos/karen.jpg', 'media/Bront%C3%AB.jpg']);
    const zip = await packTree(
      records,
      [await photo('photos/karen.jpg', 'karen'), await photo('media/Bront%C3%AB.jpg', 'moor')],
      'Berg.ged',
      now,
    );
    expect(await namesIn(zip)).toEqual(['Berg.ged', 'photos/karen.jpg', 'media/Brontë.jpg']);

    const unpacked = await unpackTree(zip);
    const read = readGedcom(unpacked?.data ?? new ArrayBuffer());
    expect(writeGedcom(read)).toBe(writeGedcom(records));
    const sources = unpacked?.photosFor(read) ?? [];
    expect(sources.map(({ file }) => file)).toEqual(['photos/karen.jpg', 'media/Bront%C3%AB.jpg']);
    const second = await sources[1].read();
    expect(second?.content.type).toBe('image/jpeg');
    expect(second?.content.size).toBe(4);
  });

  it('moves photos from places that only exist on one computer', async () => {
    const zip = await packTree(
      recordsWith('5.5.1', ['C:\\Billeder\\karen.jpg', 'https://example.com/karen.jpg?s=1']),
      [
        await photo('C:\\Billeder\\karen.jpg', 'one'),
        await photo('https://example.com/karen.jpg?s=1', 'two'),
        await photo('photos/removed.jpg', 'gone'),
      ],
      'Berg.ged',
      now,
    );
    expect(await namesIn(zip)).toEqual(['Berg.ged', 'photos/karen.jpg', 'photos/karen-2.jpg']);
    const unpacked = await unpackTree(zip);
    const read = readGedcom(unpacked?.data ?? new ArrayBuffer());
    expect(writeGedcom(read)).toContain('2 FILE photos/karen-2.jpg');
  });

  it('names the tree the way GEDCOM 7 asks for', async () => {
    const zip = await packTree(recordsWith('7.0', []), [], 'Berg.ged', now);
    expect(await namesIn(zip)).toEqual(['gedcom.ged']);
  });

  it('writes AVIF photos restored from a backup under .avif names instead of .jpg', async () => {
    const records = parseRecords(
      [
        '0 HEAD\n1 GEDC\n2 VERS 5.5.1',
        '0 @I1@ INDI\n1 NAME Karen //',
        '1 OBJE\n2 FILE photos/scan.jpg\n3 FORM jpg',
        '1 OBJE\n2 FILE photos/scan.avif\n3 FORM avif',
        '0 TRLR',
      ].join('\n'),
    );
    const restoredAvif = new Blob(['packed-avif'], { type: 'image/avif' });
    const existingAvif = new Blob(['existing-avif'], { type: 'image/avif' });
    const zip = await packTree(
      records,
      [
        {
          file: 'photos/scan.jpg',
          content: restoredAvif,
          checksum: await checksumOf(restoredAvif),
        },
        {
          file: 'photos/scan.avif',
          content: existingAvif,
          checksum: await checksumOf(existingAvif),
        },
      ],
      'Berg.ged',
      now,
    );
    expect(await namesIn(zip)).toEqual(['Berg.ged', 'photos/scan-2.avif', 'photos/scan.avif']);
    const unpacked = await unpackTree(zip);
    const read = readGedcom(unpacked?.data ?? new ArrayBuffer());
    expect(writeGedcom(read)).toContain('2 FILE photos/scan-2.avif\n3 FORM avif');
    expect(writeGedcom(read)).not.toContain('photos/scan.jpg');
  });

  it('knows when there is no tree inside', async () => {
    const { writeZip } = await import('../zip/functions');
    const { content, checksum } = await photo('a.jpg', 'a');
    expect(await unpackTree(writeZip([{ name: 'a.jpg', content, checksum }], now))).toBeUndefined();
  });
});
