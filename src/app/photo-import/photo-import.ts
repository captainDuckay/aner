import { Injectable, inject } from '@angular/core';
import { Reference } from '../family-tree/models';
import { GedcomRecords } from '../gedcom/types';
import { translate } from '../language/functions';
import { Notices } from '../notices/notices';
import { PhotoSource, StoredPhoto } from '../photo-archive/models';
import { addPhotos } from '../photo-editing/functions';
import { NewPhoto } from '../photo-editing/models';
import { documentType } from '../photos/constants';
import {
  baseNameOf,
  countFiles,
  isPicture,
  haveSameContent,
  isRecording,
  matchFiles,
  nameNewFile,
  typeOf,
  withoutExtension,
} from '../photos/functions';
import { Photos } from '../photos/photos';
import { addCopies, findSameReferences, listCopies } from '../source-copies/functions';
import { isPackage } from '../tree-archive/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { findAt, findRecord } from '../tree-editing/functions';
import { EditTree } from '../tree-editing/types';
import { TreeRoute } from '../tree-route/tree-route';
import { checksumOf, readZip } from '../zip/functions';
import { AddOptions } from './models';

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
  readonly #route = inject(TreeRoute);

  readonly #edit: EditTree = (description, change) => this.#document.edit(description, change);

  // Says if anything was added.
  async addTo(
    ownerId: string,
    files: readonly File[],
    { title, edit }: AddOptions = {},
  ): Promise<boolean> {
    const treeId = this.#route.treeId();
    return this.#add(
      files,
      () =>
        this.#route.treeId() === treeId &&
        findRecord(this.#document.records(), ownerId) !== undefined,
      (what) => translate('common.added', { what }),
      (records, added) =>
        addPhotos(
          records,
          ownerId,
          added.map((photo) =>
            isPicture({ file: photo.file, format: '' })
              ? { ...photo, title: title ?? '' }
              : { ...photo, title: title || photo.title },
          ),
        ),
      edit,
    );
  }

  async keepCopies(
    reference: Reference,
    files: readonly File[],
    { title, edit }: AddOptions = {},
  ): Promise<boolean> {
    const tree = this.#document.tree();
    const count = tree ? findSameReferences(tree, reference).length : 1;
    const source = reference.title;
    const description =
      count > 1
        ? translate('photoImport.keptCopyForFacts', {
            source,
            facts: translate('counts.facts', { count }),
          })
        : translate('photoImport.keptCopy', { source });
    const findTarget = () =>
      findAt(findRecord(this.#document.records(), reference.ownerId), reference.path);
    const target = findTarget();
    return this.#add(
      files,
      () => findTarget() === target,
      () => description,
      (records, added) =>
        addCopies(
          records,
          reference,
          added.map((copy) => ({ ...copy, title: title || copy.title })),
        ),
      edit,
      tree ? listCopies(tree).map((copy) => copy.file) : [],
    );
  }

  async #add(
    files: readonly File[],
    isStillThere: () => boolean,
    describe: (what: string) => string,
    change: (records: GedcomRecords, added: readonly NewPhoto[]) => GedcomRecords,
    edit = this.#edit,
    reusable: readonly string[] = [],
  ): Promise<boolean> {
    const added: Required<NewPhoto>[] = [];
    const sources: PhotoSource[] = [];
    const unreadable: string[] = [];
    const missing = this.#photos.missing().map(({ file }) => file);
    const taken = new Set([...this.#photos.stored(), ...missing]);
    for (const file of files) {
      if (!(await canBeUsed(file))) {
        unreadable.push(file.name);
        continue;
      }
      const known = await this.#findSame(file, reusable);
      if (added.some((copy) => copy.file === known)) continue;
      const name = known ?? nameNewFile(file.name, taken);
      taken.add(name);
      if (!known) sources.push({ file: name, read: () => readPhoto(file) });
      added.push({
        file: name,
        type: typeOf(name) || file.type,
        title: withoutExtension(baseNameOf(file.name)),
      });
    }
    if (!isStillThere()) return this.#tellItChanged();
    const isKept = await this.#keep(sources);
    if (!isKept) return false;
    if (!isStillThere()) return this.#tellItChanged();
    if (added.length > 0) {
      edit(
        describe(countFiles(added.map(({ file, type }) => ({ file, format: type })))),
        (records) => change(records, added),
      );
      if (sources.length > 0) this.#document.markPhotosChanged();
    }
    if (unreadable.length > 0) {
      this.#notices.show(
        translate('photoImport.thisBrowserCannotShowSave', { files: unreadable.join(', ') }),
      );
    }
    return added.length > 0;
  }

  // One book can prove a hundred things, and is only kept once.
  async #findSame(file: File, among: readonly string[]): Promise<string | undefined> {
    const type = typeOf(file.name);
    const candidates = new Set(among.filter((name) => type && typeOf(name) === type));
    for (const name of candidates) {
      const content = await this.#photos.read(name);
      if (content && (await haveSameContent(content, file))) return name;
    }
    return undefined;
  }

  async findMissing(files: readonly File[]): Promise<void> {
    const treeId = this.#route.treeId();
    const missing = this.#photos.missing();
    const found = (await Promise.all(files.map(listContents))).flat();
    const byPath = new Map(found.map((source) => [source.file, source]));
    const sources = [...matchFiles(missing, [...byPath.keys()])].flatMap(([file, path]) => {
      const source = byPath.get(path);
      return source ? [{ ...source, file }] : [];
    });
    if (this.#route.treeId() !== treeId) {
      this.#tellItChanged();
      return;
    }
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

  #tellItChanged(): false {
    this.#notices.show(translate('photoImport.treeHasChanged'));
    return false;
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
