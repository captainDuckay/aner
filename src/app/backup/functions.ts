import { writeGedcom } from '../gedcom/functions';
import { translate } from '../language/functions';
import { PhotoFile, PhotoIdentity, PhotoSource } from '../photo-archive/models';
import { avifType } from '../photo-packing/constants';
import {
  isDeflatableAttachment,
  shouldPackPhoto,
  withAvifExtension,
} from '../photo-packing/functions';
import { documentType } from '../photos/constants';
import { decodePath, listFiles, nameNewFile, typeOf } from '../photos/functions';
import { findSchemaProblems } from '../schema/functions';
import { stampHeader } from '../tree-editing/functions';
import { isPlaceInPackage } from '../tree-package/functions';
import { checksumOf, deflateFile, writeZip } from '../zip/functions';
import { ZipEntry, ZipFile } from '../zip/models';
import { BackupProblem } from './backup-problem';
import {
  backupFormats,
  formatName,
  gedcomName,
  manifestName,
  packedOriginsName,
  readmeName,
} from './constants';
import {
  BackedUpTree,
  Backup,
  BackupContents,
  BackupFormat,
  PackBackupOptions,
  TreeToBackUp,
} from './models';
import { BackupManifest } from './types';

type TreeEntry = BackupManifest['trees'][number];

// Computers disagree on whether capitals matter, and on how "å" is written.
const placeKey = (path: string): string => path.normalize('NFC').toLowerCase();

const isPlainPlace = (path: string): boolean =>
  isPlaceInPackage(path) && path.split('/').every((part) => part !== '' && part !== '.');

const writeDay = (time: number): string => new Date(time).toISOString();

// A photo lies where the GEDCOM file says it is whenever it can, so the folder also makes sense
// to other programs. What the tree calls it is always kept unchanged in tree.ged and the manifest.
const choosePaths = (photos: readonly PhotoFile[]): readonly string[] => {
  const taken = new Set([gedcomName]);
  return photos.map(({ file, content }) => {
    const place = decodePath(file);
    const raw =
      isPlainPlace(place) && !taken.has(placeKey(place))
        ? place
        : nameNewFile(placeKey(file), taken);
    const isPackedAvif = content.type === avifType && typeOf(raw) !== avifType;
    const candidate = isPackedAvif ? withAvifExtension(raw) : raw;
    const path = taken.has(placeKey(candidate))
      ? nameNewFile(placeKey(candidate), taken)
      : candidate;
    taken.add(placeKey(path));
    return path;
  });
};

const packAttachment = (name: string, { file, content, checksum }: PhotoFile): Promise<ZipFile> =>
  isDeflatableAttachment(file, content)
    ? deflateFile(name, content, checksum)
    : Promise.resolve({ name, content, checksum });

const packTree = async (
  { entry, records }: TreeToBackUp,
  usedPhotos: readonly PhotoFile[],
  folder: string,
  now: Date,
  packPhoto?: (photo: PhotoFile, treeId: string) => Promise<PhotoFile>,
): Promise<{
  readonly tree: TreeEntry;
  readonly files: readonly ZipFile[];
  readonly origins: readonly (readonly [string, PhotoIdentity])[];
}> => {
  const kept = packPhoto
    ? await Promise.all(
        usedPhotos.map((photo) =>
          shouldPackPhoto(photo.file, photo.content)
            ? packPhoto(photo, entry.id)
            : Promise.resolve(photo),
        ),
      )
    : usedPhotos;
  const paths = choosePaths(kept).map((path) => folder + path);
  const gedcom = folder + gedcomName;
  const attachments = await Promise.all(
    kept.map((photo, index) => packAttachment(paths[index], photo)),
  );
  const origins = kept.flatMap(({ original }, index) =>
    original ? ([[paths[index], original]] as const) : [],
  );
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
      ...attachments,
    ],
    origins,
  };
};

export const packBackup = async (
  trees: readonly TreeToBackUp[],
  now: Date,
  options?: PackBackupOptions,
): Promise<Blob> => {
  const usedByTree = trees.map(({ records, photos }) => {
    const used = new Set(listFiles(records));
    return photos.filter(({ file }) => used.has(file));
  });
  const total = options?.packPhoto
    ? usedByTree.flat().filter(({ file, content }) => shouldPackPhoto(file, content)).length
    : 0;
  let done = 0;
  if (total > 0) options?.onProgress?.(0, total);
  const packPhoto = options?.packPhoto
    ? async (photo: PhotoFile, treeId: string): Promise<PhotoFile> => {
        try {
          return await options.packPhoto!(photo, treeId);
        } finally {
          done += 1;
          options.onProgress?.(done, total);
        }
      }
    : undefined;
  const packed = await Promise.all(
    trees.map((tree, index) =>
      packTree(tree, usedByTree[index], `trees/${index + 1}/`, now, packPhoto),
    ),
  );
  const manifest: BackupManifest = {
    format: formatName,
    version: 1,
    savedAt: now.toISOString(),
    trees: packed.map(({ tree }) => tree),
  };
  const origins = Object.fromEntries(packed.flatMap((item) => item.origins));
  const packedOrigins =
    Object.keys(origins).length > 0
      ? [await deflateFile(packedOriginsName, new Blob([JSON.stringify(origins)]))]
      : [];
  return writeZip(
    [
      await deflateFile(manifestName, new Blob([JSON.stringify(manifest, null, 2)])),
      await deflateFile(readmeName, new Blob([translate('backup.readme')])),
      ...packedOrigins,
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

const readPackedOrigins = async (
  files: BackupContents['files'],
): Promise<ReadonlyMap<string, PhotoIdentity>> => {
  const entry = await files
    .get(packedOriginsName)?.()
    .catch(() => undefined);
  if (!entry || entry.isDamaged) return new Map();
  try {
    const parsed: unknown = JSON.parse(await entry.content.text());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return new Map();
    const origins = new Map<string, PhotoIdentity>();
    for (const [path, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!value || typeof value !== 'object') continue;
      const { checksum, size } = value as Partial<PhotoIdentity>;
      if (
        typeof checksum === 'number' &&
        Number.isFinite(checksum) &&
        typeof size === 'number' &&
        Number.isInteger(size) &&
        size >= 0
      ) {
        origins.set(path.normalize('NFC'), { checksum, size });
      }
    }
    return origins;
  } catch {
    return new Map();
  }
};

const readTree = async (
  tree: TreeEntry,
  savedAt: number,
  files: BackupContents['files'],
  origins: ReadonlyMap<string, PhotoIdentity>,
): Promise<BackedUpTree | undefined> => {
  const gedcom = await files
    .get(tree.gedcom)?.()
    .catch(() => undefined);
  if (!gedcom || gedcom.isDamaged) return undefined;
  const damagedPhotos = new Set<string>();
  const photos = tree.photos.flatMap(({ file, path, type }): PhotoSource[] => {
    const normalizedPath = path.normalize('NFC');
    const read = files.get(normalizedPath);
    const original = origins.get(normalizedPath);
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
              ...(original && { original }),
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
  const origins = await readPackedOrigins(files);
  const read = await Promise.all(
    trees.map((tree) => readTree(tree, readDay(savedAt), files, origins)),
  );
  const whole = read.filter((tree) => tree !== undefined);
  if (whole.length === 0) throw new BackupProblem('damaged');
  return {
    trees: whole,
    damagedTrees: trees.filter((_, index) => !read[index]).map(({ title }) => title),
  };
};
