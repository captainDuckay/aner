import { Injectable, inject } from '@angular/core';
import { translate } from '../language/functions';
import { Notices } from '../notices/notices';
import { PhotoSource, StoredPhoto } from '../photo-archive/models';
import { addPhotos } from '../photo-editing/functions';
import { documentType } from '../photos/constants';
import {
  baseNameOf,
  countFiles,
  isRecording,
  matchFiles,
  nameNewFile,
  typeOf,
  withoutExtension,
} from '../photos/functions';
import { Photos } from '../photos/photos';
import { isPackage } from '../tree-archive/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { checksumOf, readZip } from '../zip/functions';

const vectorType = 'image/svg+xml';

const canBeUsed = (file: File): Promise<boolean> =>
  [vectorType, documentType].includes(file.type) ||
  isRecording({ file: file.name, format: file.type })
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
    const added: { file: string; type: string; title: string; source: PhotoSource }[] = [];
    const unreadable: string[] = [];
    const missing = this.#photos.missing().map(({ file }) => file);
    const taken = new Set([...this.#photos.stored(), ...missing]);
    for (const file of files) {
      if (!(await canBeUsed(file))) {
        unreadable.push(file.name);
        continue;
      }
      const name = nameNewFile(file.name, taken);
      taken.add(name);
      added.push({
        file: name,
        type: typeOf(name) || file.type,
        title: file.type.startsWith('image/') ? '' : withoutExtension(baseNameOf(file.name)),
        source: { file: name, read: () => readPhoto(file) },
      });
    }
    const isKept = await this.#keep(added.map(({ source }) => source));
    if (!isKept) return;
    if (added.length > 0) {
      this.#document.edit(
        translate('common.added', {
          what: countFiles(added.map(({ file, type }) => ({ file, format: type }))),
        }),
        (records) => addPhotos(records, ownerId, added),
      );
      this.#document.markPhotosChanged();
    }
    if (unreadable.length > 0) {
      this.#notices.show(
        translate('photoImport.thisBrowserCannotShowSave', { files: unreadable.join(', ') }),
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
        ? translate('photoImport.noneOfPhotosWereThere')
        : translate('photoImport.foundOf', {
            count: sources.length,
            photos: countFiles(missing),
          }),
    );
  }

  async #keep(sources: readonly PhotoSource[]): Promise<boolean> {
    try {
      if (sources.length > 0) await this.#photos.keep(sources);
      return true;
    } catch {
      this.#notices.show(translate('photoImport.thisBrowserHasNoRoom'));
      return false;
    }
  }
}
