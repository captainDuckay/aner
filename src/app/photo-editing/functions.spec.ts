import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords, writeGedcom } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { addPhotos, captionPhoto, preferPhoto, removePhoto } from './functions';

const older = parseRecords('0 HEAD\n1 GEDC\n2 VERS 5.5.1\n0 @I1@ INDI\n1 NAME Karen //\n0 TRLR');
const newer = parseRecords('0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n1 NAME Karen //\n0 TRLR');
const photos = [
  { file: 'photos/karen.jpg', type: 'image/jpeg' },
  { file: 'photos/school.png', type: 'image/png' },
];
const mediaOf = (records: GedcomRecords) => buildFamilyTree(records).people.get('I1')?.media ?? [];
const filesOf = (records: GedcomRecords) => mediaOf(records).map(({ file }) => file);
const indexOf = (records: GedcomRecords, file: string) =>
  mediaOf(records).find((media) => media.file === file)?.index ?? -1;

describe('photos in a file', () => {
  it('are written the way each version of GEDCOM does it', () => {
    expect(writeGedcom(addPhotos(older, 'I1', photos.slice(0, 1)))).toContain(
      '1 OBJE\n2 FILE photos/karen.jpg\n3 FORM jpg\n',
    );
    const modern = writeGedcom(addPhotos(newer, 'I1', photos.slice(0, 1)));
    expect(modern).toContain('1 OBJE @O1@\n');
    expect(modern).toContain('0 @O1@ OBJE\n1 FILE photos/karen.jpg\n2 FORM image/jpeg\n0 TRLR');
  });

  it.each([
    ['5.5.1', older],
    ['7.0', newer],
  ])('can get a caption, come first and go again in %s', (_, start) => {
    const added = addPhotos(start, 'I1', photos);
    expect(filesOf(added)).toEqual(['photos/karen.jpg', 'photos/school.png']);

    const school = indexOf(added, 'photos/school.png');
    const captioned = captionPhoto(added, 'I1', school, 'Karen at school, 1912');
    expect(mediaOf(captioned)[1].title).toBe('Karen at school, 1912');
    expect(mediaOf(captionPhoto(captioned, 'I1', school, ''))[1].title).toBe('');

    const preferred = preferPhoto(captioned, 'I1', school);
    expect(filesOf(preferred)).toEqual(['photos/school.png', 'photos/karen.jpg']);

    const first = removePhoto(preferred, 'I1', indexOf(preferred, 'photos/school.png'));
    const none = removePhoto(first, 'I1', indexOf(first, 'photos/karen.jpg'));
    expect(writeGedcom(none)).toBe(writeGedcom(start));
  });

  it('moves the mark other programs put on the main photo', () => {
    const marked = parseRecords(
      '0 @I1@ INDI\n1 OBJE\n2 FILE a.jpg\n2 _PRIM Y\n1 OBJE\n2 FILE b.jpg',
    );
    const changed = mediaOf(preferPhoto(marked, 'I1', 1));
    expect(changed.map(({ file, isPreferred }) => [file, isPreferred])).toEqual([
      ['b.jpg', true],
      ['a.jpg', false],
    ]);
  });

  it('shows photos of a wedding to both partners, and leaves shared photos in the file', () => {
    const records = parseRecords(
      [
        '0 @I1@ INDI\n1 NAME Karen //\n1 FAMS @F1@\n1 OBJE @M1@',
        '0 @I2@ INDI\n1 NAME Niels //\n1 FAMS @F1@\n1 OBJE @M1@',
        '0 @F1@ FAM\n1 WIFE @I1@\n1 HUSB @I2@\n1 MARR\n2 OBJE\n3 FILE wedding.jpg',
        '0 @M1@ OBJE\n1 FILE both.jpg',
      ].join('\n'),
    );
    expect(filesOf(records)).toEqual(['both.jpg', 'wedding.jpg']);
    const removed = removePhoto(records, 'I1', indexOf(records, 'both.jpg'));
    expect(
      buildFamilyTree(removed)
        .people.get('I2')
        ?.media.map(({ file }) => file),
    ).toEqual(['both.jpg', 'wedding.jpg']);
  });
});
