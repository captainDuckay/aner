import { Injectable, inject } from '@angular/core';
import { Notices } from '../notices/notices';
import { PhotoSource, StoredPhoto } from '../photo-archive/models';
import { addPhotos } from '../photo-editing/functions';
import { matchFiles, nameNewFile, typeOf } from '../photos/functions';
import { Photos } from '../photos/photos';
import { countOf } from '../text/functions';
import { isPackage } from '../tree-archive/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { checksumOf, readZip } from '../zip/functions';

const vectorType = 'image/svg+xml';

const canBeShown = (file: File): Promise<boolean> =>
  file.type === vectorType
    ? Promise.resolve(true)
    : createImageBitmap(file, { resizeWidth: 1, resizeHeight: 1 }).then(
        (bitmap) => {
          bitmap.close();
          return true;
        },
        () => false,
      );

const readPhoto = async (file: File): Promise<StoredPhoto> => ({
  content: file.slice(0, file.size, typeOf(file.name) || file.type),
  checksum: await checksumOf(file),
});

const listContents = async (file: File): Promise<readonly PhotoSource[]> => {
  const path = file.webkitRelativePath || file.name;
  if (!isPackage(file.name)) return [{ file: path, read: () => readPhoto(file) }];
  const entries = await readZip(file).catch(() => []);
  return entries.map((entry) => ({
    file: `${path}/${entry.name}`,
    read: async () => {
      const content = await entry.read();
      const type = typeOf(entry.name);
      return { content: content.slice(0, content.size, type), checksum: entry.checksum };
    },
  }));
};

@Injectable({ providedIn: 'root' })
export class PhotoImport {
  readonly #document = inject(TreeDocument);
  readonly #notices = inject(Notices);
  readonly #photos = inject(Photos);

  async addTo(ownerId: string, files: readonly File[]): Promise<void> {
    const added: { file: string; type: string; source: PhotoSource }[] = [];
    const unreadable: string[] = [];
    const missing = this.#photos.missing().map(({ file }) => file);
    const taken = new Set([...this.#photos.stored(), ...missing]);
    for (const file of files) {
      if (!(await canBeShown(file))) {
        unreadable.push(file.name);
        continue;
      }
      const name = nameNewFile(file.name, taken);
      taken.add(name);
      added.push({
        file: name,
        type: typeOf(name) || file.type,
        source: { file: name, read: () => readPhoto(file) },
      });
    }
    const isKept = await this.#keep(added.map(({ source }) => source));
    if (!isKept) return;
    if (added.length > 0) {
      this.#document.edit(`Added ${countOf(added.length, 'photo', 'photos')}`, (records) =>
        addPhotos(records, ownerId, added),
      );
      this.#document.markPhotosChanged();
    }
    if (unreadable.length > 0) {
      this.#notices.show(
        `This browser cannot show ${unreadable.join(', ')}. Save it as a JPEG and try again.`,
      );
    }
  }

  async findMissing(files: readonly File[]): Promise<void> {
    const missing = this.#photos.missing();
    const found = (await Promise.all(files.map(listContents))).flat();
    const byPath = new Map(found.map((source) => [source.file, source]));
    const sources = [...matchFiles(missing, [...byPath.keys()])].flatMap(([file, path]) => {
      const source = byPath.get(path);
      return source ? [{ ...source, file }] : [];
    });
    if (!(await this.#keep(sources))) return;
    this.#notices.show(
      sources.length === 0
        ? 'None of the photos were there. Try the folder your other program saved them in.'
        : `Found ${sources.length} of ${countOf(missing.length, 'photo', 'photos')}`,
    );
  }

  async #keep(sources: readonly PhotoSource[]): Promise<boolean> {
    try {
      if (sources.length > 0) await this.#photos.keep(sources);
      return true;
    } catch {
      this.#notices.show('This browser has no room for these photos. Nothing was added.');
      return false;
    }
  }
}
