import { writeGedcom } from '../gedcom/functions';
import { translate } from '../language/functions';
import { PhotoSource } from '../photo-archive/models';
import { documentType } from '../photos/constants';
import { decodePath, listFiles, nameNewFile, typeOf } from '../photos/functions';
import { findSchemaProblems } from '../schema/functions';
import { stampHeader } from '../tree-editing/functions';
import { isPlaceInPackage } from '../tree-package/functions';
import { checksumOf, deflateFile, writeZip } from '../zip/functions';
import { ZipEntry, ZipFile } from '../zip/models';
import { BackupProblem } from './backup-problem';
import { backupFormats, formatName, gedcomName, manifestName, readmeName } from './constants';
import { BackedUpTree, Backup, BackupContents, BackupFormat, TreeToBackUp } from './models';
import { BackupManifest } from './types';

type TreeEntry = BackupManifest['trees'][number];

// Computers disagree on whether capitals matter, and on how "å" is written.
const placeKey = (path: string): string => path.normalize('NFC').toLowerCase();

const isPlainPlace = (path: string): boolean =>
  isPlaceInPackage(path) && path.split('/').every((part) => part !== '' && part !== '.');

const writeDay = (time: number): string => new Date(time).toISOString();

// A photo lies where the GEDCOM file says it is whenever it can, so the folder also makes sense
// to other programs. What the tree calls it is written in the manifest in any case.
const choosePaths = (files: readonly string[]): readonly string[] => {
  const taken = new Set([gedcomName]);
  return files.map((file) => {
    const place = decodePath(file);
    const isFree = isPlainPlace(place) && !taken.has(placeKey(place));
    const path = isFree ? place : nameNewFile(placeKey(file), taken);
    taken.add(placeKey(path));
    return path;
  });
};

const packTree = async (
  { entry, records, photos }: TreeToBackUp,
  folder: string,
  now: Date,
): Promise<{ readonly tree: TreeEntry; readonly files: readonly ZipFile[] }> => {
  const used = new Set(listFiles(records));
  const kept = photos.filter(({ file }) => used.has(file));
  const paths = choosePaths(kept.map(({ file }) => file)).map((path) => folder + path);
  const gedcom = folder + gedcomName;
  return {
    tree: {
      id: entry.id,
      title: entry.title,
      createdAt: writeDay(entry.createdAt),
      changedAt: writeDay(entry.changedAt),
      ...(entry.photosChangedAt && { photosChangedAt: writeDay(entry.photosChangedAt) }),
      gedcom,
      photos: kept.map(({ file, content }, index) => ({
        file,
        path: paths[index],
        type: content.type,
      })),
    },
    files: [
      await deflateFile(gedcom, new Blob([writeGedcom(stampHeader(records, now))])),
      ...kept.map(({ content, checksum }, index) => ({ name: paths[index], content, checksum })),
    ],
  };
};

export const packBackup = async (trees: readonly TreeToBackUp[], now: Date): Promise<Blob> => {
  const packed = await Promise.all(
    trees.map((tree, index) => packTree(tree, `trees/${index + 1}/`, now)),
  );
  const manifest: BackupManifest = {
    format: formatName,
    version: 1,
    savedAt: now.toISOString(),
    trees: packed.map(({ tree }) => tree),
  };
  return writeZip(
    [
      await deflateFile(manifestName, new Blob([JSON.stringify(manifest, null, 2)])),
      await deflateFile(readmeName, new Blob([translate('backup.readme')])),
      ...packed.flatMap(({ files }) => files),
    ],
    now,
  );
};

const readVersion = (manifest: unknown): number => {
  const { format, version } = (manifest ?? {}) as Partial<BackupManifest>;
  if (format !== formatName || !Number.isInteger(version)) throw new BackupProblem('damaged');
  return Number(version);
};

const check = ({ manifest }: BackupContents, { version, schema }: BackupFormat): void => {
  if (readVersion(manifest) !== version || findSchemaProblems(schema, manifest as object).length) {
    throw new BackupProblem('damaged');
  }
};

// One step for each version in between, so a step only ever has to know the version before it.
export const bringUpToDate = async (
  contents: BackupContents,
  formats: readonly BackupFormat[] = backupFormats,
): Promise<BackupContents> => {
  const version = readVersion(contents.manifest);
  const start = formats.findIndex((format) => format.version === version);
  if (start < 0) {
    throw new BackupProblem(version > (formats.at(-1)?.version ?? 0) ? 'newer' : 'damaged');
  }
  check(contents, formats[start]);
  let current = contents;
  for (const format of formats.slice(start + 1)) {
    current = (await format.upgrade?.(current)) ?? current;
    check(current, format);
  }
  return current;
};

// Someone may have unpacked the backup and packed it again, with a folder around it.
const findManifest = (entries: readonly ZipEntry[]): ZipEntry | undefined =>
  entries.find(({ name }) => name === manifestName) ??
  entries.find(({ name }) => name.endsWith(`/${manifestName}`));

export const isBackup = (entries: readonly ZipEntry[]): boolean =>
  findManifest(entries) !== undefined;

const unpack = async (entries: readonly ZipEntry[]): Promise<BackupContents> => {
  const found = findManifest(entries);
  if (!found) throw new BackupProblem('damaged');
  const folder = found.name.slice(0, -manifestName.length);
  const files: BackupContents['files'] = new Map(
    entries
      .filter(({ name }) => name.startsWith(folder))
      .map((entry) => [
        entry.name.slice(folder.length).normalize('NFC'),
        async () => {
          const content = await entry.read();
          const checksum = await checksumOf(content);
          return { content, checksum, isDamaged: checksum !== entry.checksum };
        },
      ]),
  );
  try {
    const manifest = await files.get(manifestName)?.();
    if (!manifest || manifest.isDamaged) throw new BackupProblem('damaged');
    return { manifest: JSON.parse(await manifest.content.text()) as unknown, files };
  } catch {
    throw new BackupProblem('damaged');
  }
};

// A file that claims to be a page must never open as one.
const isMedia = (type: string): boolean => type === documentType || /^(?:image|audio)\//.test(type);

const readDay = (day: string): number => {
  const time = Date.parse(day);
  if (Number.isNaN(time)) throw new BackupProblem('damaged');
  return time;
};

const readTree = async (
  tree: TreeEntry,
  savedAt: number,
  files: BackupContents['files'],
): Promise<BackedUpTree | undefined> => {
  const gedcom = await files
    .get(tree.gedcom)?.()
    .catch(() => undefined);
  if (!gedcom || gedcom.isDamaged) return undefined;
  const damagedPhotos = new Set<string>();
  const photos = tree.photos.flatMap(({ file, path, type }): PhotoSource[] => {
    const read = files.get(path.normalize('NFC'));
    const mediaType = isMedia(type) ? type : typeOf(file);
    if (!read) {
      damagedPhotos.add(file);
      return [];
    }
    return [
      {
        file,
        // A scratch in a photo is better than no photo, so it is kept and told about.
        read: async () => {
          const photo = await read().catch(() => undefined);
          if (!photo || photo.isDamaged) damagedPhotos.add(file);
          return (
            photo && {
              content: photo.content.slice(0, photo.content.size, mediaType),
              checksum: photo.checksum,
            }
          );
        },
      },
    ];
  });
  return {
    id: tree.id,
    title: tree.title,
    savedAt,
    createdAt: readDay(tree.createdAt),
    changedAt: readDay(tree.changedAt),
    photosChangedAt: tree.photosChangedAt ? readDay(tree.photosChangedAt) : undefined,
    gedcom: await gedcom.content.text(),
    photos,
    damagedPhotos,
  };
};

export const readBackup = async (entries: readonly ZipEntry[]): Promise<Backup> => {
  const { manifest, files } = await bringUpToDate(await unpack(entries));
  const { savedAt, trees } = manifest as BackupManifest;
  const read = await Promise.all(trees.map((tree) => readTree(tree, readDay(savedAt), files)));
  const whole = read.filter((tree) => tree !== undefined);
  if (whole.length === 0) throw new BackupProblem('damaged');
  return {
    trees: whole,
    damagedTrees: trees.filter((_, index) => !read[index]).map(({ title }) => title),
  };
};
