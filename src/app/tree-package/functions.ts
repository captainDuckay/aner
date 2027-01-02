import { usesVersion7, writeGedcom } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { PhotoFile } from '../photo-archive/models';
import { avifType } from '../photo-packing/constants';
import { withAvifExtension } from '../photo-packing/functions';
import { decodePath, listFiles, matchFiles, nameNewFile, typeOf } from '../photos/functions';
import { checksumOf, readZip, writeZip } from '../zip/functions';
import { gedzipTreeName } from './constants';
import { UnpackedTree } from './models';

export const isPlaceInPackage = (file: string): boolean =>
  !/^\/|\\|^\w+:|(?:^|\/)\.\.(?:\/|$)|%(?![\da-f]{2})/i.test(file);

export const moveFiles = (
  record: GedcomRecord,
  placeOf: ReadonlyMap<string, string>,
  formOf?: ReadonlyMap<string, string>,
): GedcomRecord => {
  if (record.tag === 'FILE') {
    const key = record.value.trim();
    const place = placeOf.get(key);
    const form = formOf?.get(key);
    let isChanged = place !== undefined && place !== record.value;
    const children = record.children.map((child) => {
      if (child.tag === 'FORM' && form && child.value !== form) {
        isChanged = true;
        return { ...child, value: form };
      }
      const moved = moveFiles(child, placeOf, formOf);
      isChanged ||= moved !== child;
      return moved;
    });
    return isChanged ? { ...record, value: place ?? record.value, children } : record;
  }
  let isChanged = false;
  const children = record.children.map((child) => {
    const moved = moveFiles(child, placeOf, formOf);
    isChanged ||= moved !== child;
    return moved;
  });
  if (isChanged && record.tag === 'OBJE' && formOf?.size) {
    const files = children.filter(({ tag }) => tag === 'FILE');
    const allAvif = files.length > 0 && files.every(({ value }) => typeOf(value) === avifType);
    if (allAvif) {
      const form = [...formOf.values()][0];
      return {
        ...record,
        children: children.map((child) =>
          child.tag === 'FORM' ? { ...child, value: form } : child,
        ),
      };
    }
  }
  return isChanged ? { ...record, children } : record;
};

const choosePlaces = (
  photos: readonly PhotoFile[],
): {
  readonly places: ReadonlyMap<string, string>;
  readonly retyped: ReadonlySet<string>;
} => {
  const needsAvifName = ({ file, content }: PhotoFile): boolean =>
    content.type === avifType && typeOf(file) !== avifType;
  const taken = new Set(
    photos
      .filter((photo) => isPlaceInPackage(photo.file) && !needsAvifName(photo))
      .map(({ file }) => file),
  );
  const retyped = new Set<string>();
  const places = new Map(
    photos.map((photo) => {
      const { file } = photo;
      const base = isPlaceInPackage(file) ? file : nameNewFile(file, taken);
      if (!needsAvifName(photo)) {
        taken.add(base);
        return [file, base] as const;
      }
      retyped.add(file);
      const candidate = withAvifExtension(base);
      const place = taken.has(candidate) ? nameNewFile(candidate, taken) : candidate;
      taken.add(place);
      return [file, place] as const;
    }),
  );
  return { places, retyped };
};

export const packTree = async (
  records: GedcomRecords,
  photos: readonly PhotoFile[],
  treeName: string,
  now: Date,
): Promise<Blob> => {
  const used = new Set(listFiles(records));
  const kept = photos.filter(({ file }) => used.has(file));
  const { places, retyped } = choosePlaces(kept);
  const avifForm = usesVersion7(records) ? avifType : 'avif';
  const formOf =
    retyped.size > 0 ? new Map([...retyped].map((file) => [file, avifForm])) : undefined;
  const text = writeGedcom(records.map((record) => moveFiles(record, places, formOf)));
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
