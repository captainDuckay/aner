import { usesVersion7, writeGedcom } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { PhotoFile } from '../photo-archive/models';
import { decodePath, listFiles, matchFiles, nameNewFile, typeOf } from '../photos/functions';
import { checksumOf, readZip, writeZip } from '../zip/functions';
import { gedzipTreeName } from './constants';
import { UnpackedTree } from './models';

export const isPlaceInPackage = (file: string): boolean =>
  !/^\/|\\|^\w+:|(?:^|\/)\.\.(?:\/|$)|%(?![\da-f]{2})/i.test(file);

export const moveFiles = (
  record: GedcomRecord,
  placeOf: ReadonlyMap<string, string>,
): GedcomRecord => {
  const place = record.tag === 'FILE' ? placeOf.get(record.value.trim()) : undefined;
  let isChanged = place !== undefined && place !== record.value;
  const children = record.children.map((child) => {
    const moved = moveFiles(child, placeOf);
    isChanged ||= moved !== child;
    return moved;
  });
  return isChanged ? { ...record, value: place ?? record.value, children } : record;
};

const choosePlaces = (files: readonly string[]): ReadonlyMap<string, string> => {
  const taken = new Set(files.filter(isPlaceInPackage));
  return new Map(
    files.map((file) => {
      if (isPlaceInPackage(file)) return [file, file] as const;
      const place = nameNewFile(file, taken);
      taken.add(place);
      return [file, place] as const;
    }),
  );
};

export const packTree = async (
  records: GedcomRecords,
  photos: readonly PhotoFile[],
  treeName: string,
  now: Date,
): Promise<Blob> => {
  const used = new Set(listFiles(records));
  const kept = photos.filter(({ file }) => used.has(file));
  const places = choosePlaces(kept.map(({ file }) => file));
  const text = writeGedcom(records.map((record) => moveFiles(record, places)));
  const tree = new Blob([text]);
  return writeZip(
    [
      {
        name: usesVersion7(records) ? gedzipTreeName : treeName,
        content: tree,
        checksum: await checksumOf(tree),
      },
      ...kept.map(({ file, content, checksum }) => ({
        name: decodePath(places.get(file) ?? file),
        content,
        checksum,
      })),
    ],
    now,
  );
};

export const unpackTree = async (file: Blob): Promise<UnpackedTree | undefined> => {
  const entries = (await readZip(file)).filter(({ name }) => !/^__MACOSX\/|\/$/.test(name));
  const trees = entries.filter(({ name }) => /\.ged(?:com)?$/i.test(name));
  const tree = trees.find(({ name }) => name === gedzipTreeName) ?? trees[0];
  if (!tree) return undefined;
  const others = new Map(
    entries.filter((entry) => entry !== tree).map((entry) => [entry.name, entry]),
  );
  return {
    data: await (await tree.read()).arrayBuffer(),
    photosFor: (records) => {
      const wanted = [...new Set(listFiles(records))].map((name) => ({ file: name, title: '' }));
      return [...matchFiles(wanted, [...others.keys()])].flatMap(([wantedFile, name]) => {
        const entry = others.get(name);
        if (!entry) return [];
        const { checksum } = entry;
        const read = async () => {
          const content = await entry.read();
          return { content: content.slice(0, content.size, typeOf(name)), checksum };
        };
        return [{ file: wantedFile, read }];
      });
    },
  };
};
