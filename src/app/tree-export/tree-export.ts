import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { gedcomType } from '../file-access/constants';
import {
  askPermission,
  canShareFiles,
  findFilePickers,
  gedcomFileTypes,
  isCancelled,
  isPermitted,
  offerDownload,
  packageFileTypes,
  writeToFile,
} from '../file-access/functions';
import { writeGedcom } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { translate } from '../language/functions';
import { hideLiving } from '../living/functions';
import { Notices } from '../notices/notices';
import { Photos } from '../photos/photos';
import { fileNameFor, isPackage, packageExtension } from '../tree-archive/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { keepStartPerson, stampHeader } from '../tree-editing/functions';

@Injectable({ providedIn: 'root' })
export class TreeExport {
  readonly #document = inject(TreeDocument);
  readonly #notices = inject(Notices);
  readonly #photos = inject(Photos);

  readonly canChooseFile = findFilePickers() !== undefined;
  readonly canShare = canShareFiles();
  readonly linkedFileName = computed(() => this.#document.entry()?.file?.handle.name);
  readonly hasPhotos = computed(() => this.#photos.stored().size > 0);
  readonly onlyLacksPhotos = computed(
    () => this.#document.hasUnkeptPhotos() && !this.#document.hasUnkeptChanges(),
  );
  readonly #newerFile = signal<File | undefined>(undefined);
  readonly newerFile = this.#newerFile.asReadonly();
  readonly hasNewerFile = computed(() => this.#newerFile() !== undefined);
  readonly #treeId = computed(() => this.#document.entry()?.id);

  constructor() {
    const controller = new AbortController();
    const check = () => untracked(() => void this.#checkLinkedFile());
    window.addEventListener('focus', check, { signal: controller.signal });
    document.addEventListener('visibilitychange', check, { signal: controller.signal });
    inject(DestroyRef).onDestroy(() => controller.abort());
    effect(() => {
      this.#treeId();
      untracked(() => this.#newerFile.set(undefined));
      check();
    });
  }

  async save(): Promise<void> {
    const file = this.#document.entry()?.file;
    const cannotHoldPhotos = this.onlyLacksPhotos() && !isPackage(file?.handle.name ?? '');
    if (!file || cannotHoldPhotos) return this.canChooseFile ? this.saveAs() : this.download();
    if (!(await askPermission(file.handle, 'readwrite'))) return this.download();
    const current = await file.handle.getFile();
    if (current.lastModified > file.modifiedAt) {
      this.#newerFile.set(current);
      return;
    }
    await this.#writeTo(file.handle);
  }

  async saveAs(): Promise<void> {
    try {
      const handle = await findFilePickers()?.showSaveFilePicker({
        suggestedName: this.#fileName(this.#extension()),
        types: this.hasPhotos() ? packageFileTypes() : gedcomFileTypes(),
      });
      if (handle) await this.#writeTo(handle);
    } catch (error) {
      if (!isCancelled(error)) throw error;
    }
  }

  async download(includesPhotos = this.hasPhotos()): Promise<void> {
    const name = this.#fileName(includesPhotos ? this.#extension() : '.ged');
    offerDownload(name, await this.#createFile(includesPhotos));
    this.#document.markKept({ includesPhotos });
    this.#notices.show(translate('treeExport.downloadedKeepFileSomewhereSafe'));
  }

  async share(): Promise<void> {
    const includesPhotos = this.hasPhotos();
    const name = this.#fileName(includesPhotos ? this.#extension() : '.ged');
    const content = await this.#createFile(includesPhotos);
    try {
      await navigator.share({ files: [new File([content], name, { type: content.type })] });
    } catch (error) {
      if (!isCancelled(error)) await this.download();
    }
  }

  downloadWithoutLiving(): void {
    const tree = this.#document.tree();
    if (!tree) return;
    const records = hideLiving(this.#document.records(), tree, new Date());
    offerDownload(
      this.#fileName('.ged', translate('treeExport.withoutLivingPeople')),
      this.#toFile(records),
    );
    this.#notices.show(translate('treeExport.downloadedCopyWithoutDetailsAbout'));
  }

  async useNewerFile(): Promise<void> {
    const [file, linked] = [this.#newerFile(), this.#document.entry()?.file];
    if (!file || !linked) return;
    const { readFile } = await import('../tree-import/functions');
    const read = await readFile(file);
    this.#newerFile.set(undefined);
    if ('advice' in read) {
      this.#notices.show(translate('treeExport.versionHereIsUnchanged', { change: read.title }));
      return;
    }
    if (isPackage(file.name)) await this.#photos.replaceWith(read.photos);
    const records = keepStartPerson(read.content.records, this.#document.records());
    this.#document.replaceWith(records, { ...linked, modifiedAt: file.lastModified });
    this.#notices.show(translate('treeExport.wasChangedByAnotherProgram', { file: file.name }));
  }

  async keepMine(): Promise<void> {
    const linked = this.#document.entry()?.file;
    this.#newerFile.set(undefined);
    if (linked) await this.#writeTo(linked.handle);
  }

  async #checkLinkedFile(): Promise<void> {
    const linked = this.#document.entry()?.file;
    if (document.hidden || !linked || !(await isPermitted(linked.handle, 'read'))) return;
    const file = await linked.handle.getFile().catch(() => undefined);
    const isStillLinked = this.#document.entry()?.file === linked;
    if (!file || !isStillLinked || file.lastModified <= linked.modifiedAt) return;
    this.#newerFile.set(file);
    if (!this.#document.hasUnkeptChanges()) await this.useNewerFile();
  }

  async #writeTo(handle: FileSystemFileHandle): Promise<void> {
    const includesPhotos = isPackage(handle.name);
    const file = await writeToFile(handle, await this.#createFile(includesPhotos));
    this.#document.markKept({
      file: { handle, modifiedAt: file.lastModified },
      includesPhotos,
    });
    this.#notices.show(translate('treeExport.savedTo', { file: handle.name }));
  }

  async #createFile(includesPhotos: boolean): Promise<Blob> {
    const now = new Date();
    const records = stampHeader(this.#document.records(), now);
    if (!includesPhotos) return this.#toFile(records);
    const [{ packTree }, photos] = await Promise.all([
      import('../tree-package/functions'),
      this.#photos.readAll(),
    ]);
    return packTree(records, photos, this.#fileName('.ged'), now);
  }

  #toFile(records: GedcomRecords): Blob {
    return new Blob([writeGedcom(records)], { type: gedcomType });
  }

  #extension(): string {
    return this.hasPhotos() ? packageExtension(this.#document.records()) : '.ged';
  }

  #fileName(extension: string, suffix = ''): string {
    return fileNameFor(`${this.#document.entry()?.title ?? ''}${suffix}`, extension);
  }
}
