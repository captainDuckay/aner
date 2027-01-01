import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { gedcomType } from '../file-access/constants';
import {
  askPermission,
  canShare,
  findFilePickers,
  gedcomFileTypes,
  isCancelled,
  isPermitted,
  offerDownload,
  packageFileTypes,
  shareFile,
  writeToFile,
} from '../file-access/functions';
import { usesVersion7, writeGedcom } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { translate } from '../language/functions';
import { Notices } from '../notices/notices';
import { PhotoFile } from '../photo-archive/models';
import { Photos } from '../photos/photos';
import { fileNameFor, isPackage, packageExtension } from '../tree-archive/functions';
import { SavedFile } from '../tree-document/models';
import { TreeDocument } from '../tree-document/tree-document';
import { keepStartPerson, stampHeader } from '../tree-editing/functions';
import { Snapshot } from './models';

@Injectable({ providedIn: 'root' })
export class TreeExport {
  readonly #document = inject(TreeDocument);
  readonly #notices = inject(Notices);
  readonly #photos = inject(Photos);

  readonly canChooseFile = findFilePickers() !== undefined;
  readonly canShare = canShare(new File([], 'tree.ged', { type: gedcomType }));
  readonly linkedFileName = computed(() => this.#document.entry()?.file?.handle.name);
  readonly hasPhotos = computed(() => this.#photos.stored().size > 0);
  readonly onlyLacksPhotos = computed(
    () => this.#document.hasUnsavedPhotos() && !this.#document.hasUnsavedChanges(),
  );
  readonly isVersion7 = computed(() => usesVersion7(this.#document.records()));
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
    const snapshot = this.#takeSnapshot();
    const cannotHoldPhotos = this.onlyLacksPhotos() && !isPackage(file?.handle.name ?? '');
    if (!file || cannotHoldPhotos) {
      await (this.canChooseFile ? this.saveAs() : this.download());
      return;
    }
    const isStillLinked = () => this.#document.entry()?.file === file;
    const isAllowed = await askPermission(file.handle, 'readwrite');
    if (!isStillLinked()) return;
    if (!isAllowed) {
      await this.download();
      return;
    }
    const current = await file.handle.getFile();
    if (!isStillLinked()) return;
    if (current.lastModified > file.modifiedAt) {
      this.#newerFile.set(current);
      return;
    }
    await this.#writeTo(file.handle, snapshot);
  }

  async saveAs(): Promise<void> {
    const snapshot = this.#takeSnapshot();
    try {
      const handle = await findFilePickers()?.showSaveFilePicker({
        suggestedName: this.#fileName(this.#extension()),
        types: this.hasPhotos() ? packageFileTypes() : gedcomFileTypes(),
      });
      if (handle) await this.#writeTo(handle, snapshot);
    } catch (error) {
      if (!isCancelled(error)) throw error;
    }
  }

  async download(includesPhotos = this.hasPhotos()): Promise<string> {
    const name = this.#fileName(includesPhotos ? this.#extension() : '.ged');
    const snapshot = this.#takeSnapshot();
    offerDownload(name, await this.#createFile(snapshot, includesPhotos));
    this.#markSaved(snapshot, { includesPhotos });
    this.#notices.show(translate('treeExport.downloadedKeepFileSomewhereSafe'));
    return name;
  }

  async share(): Promise<void> {
    const includesPhotos = this.hasPhotos();
    const name = this.#fileName(includesPhotos ? this.#extension() : '.ged');
    const content = await this.#createFile(this.#takeSnapshot(), includesPhotos);
    await shareFile(new File([content], name, { type: content.type }));
  }

  async downloadAsVersion7(): Promise<string> {
    const now = new Date();
    const suffix = ' (GEDCOM 7)';
    const [snapshot, hasPhotos] = [this.#takeSnapshot(), this.hasPhotos()];
    const [{ upgradeToVersion7 }, { upgradePath }] = await Promise.all([
      import('../gedcom-upgrade/functions'),
      import('../gedcom-upgrade/values'),
    ]);
    const records = stampHeader(upgradeToVersion7(snapshot.records), now);
    const extension = hasPhotos ? packageExtension(records) : '.ged';
    const name = fileNameFor(`${snapshot.title}${suffix}`, extension);
    if (hasPhotos) {
      const photos = (await this.#photos.readAll(snapshot.treeId)).map((photo) => ({
        ...photo,
        file: upgradePath(photo.file),
      }));
      offerDownload(name, await this.#pack(snapshot.title, records, photos, now));
    } else {
      offerDownload(name, this.#toFile(records));
    }
    this.#notices.show(translate('treeExport.downloadedCopyAsVersion7'));
    return name;
  }

  async downloadWithoutPrivate(): Promise<string | undefined> {
    const tree = this.#document.tree();
    if (!tree) return undefined;
    const name = this.#fileName('.ged', translate('treeExport.withoutPrivatePeople'));
    const snapshot = this.#takeSnapshot();
    const { leaveOutPrivate } = await import('../publishing/functions');
    const { records } = leaveOutPrivate(snapshot.records, tree, new Date());
    offerDownload(name, this.#toFile(records));
    this.#notices.show(translate('treeExport.downloadedCopyWithoutDetailsAbout'));
    return name;
  }

  async useNewerFile(): Promise<void> {
    const [file, linked] = [this.#newerFile(), this.#document.entry()?.file];
    if (!file || !linked) return;
    const { readFile } = await import('../tree-import/functions');
    const read = await readFile(file);
    if (this.#document.entry()?.file !== linked) return;
    this.#newerFile.set(undefined);
    if ('advice' in read) {
      this.#notices.show(translate('treeExport.versionHereIsUnchanged', { change: read.title }));
      return;
    }
    if (isPackage(file.name)) await this.#photos.replaceWith(read.photos);
    if (this.#document.entry()?.file !== linked) return;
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
    if (!this.#document.hasUnsavedChanges()) await this.useNewerFile();
  }

  // Another tree can be opened, or this one changed, while the file is being made.
  #takeSnapshot(): Snapshot {
    const { id, title } = this.#document.entry() ?? {};
    return { treeId: id, title: title ?? '', records: this.#document.records() };
  }

  #markSaved({ treeId, records }: Snapshot, saved: Omit<SavedFile, 'records'>): void {
    if (this.#treeId() === treeId) this.#document.markSaved({ ...saved, records });
  }

  async #writeTo(handle: FileSystemFileHandle, snapshot = this.#takeSnapshot()): Promise<void> {
    const includesPhotos = isPackage(handle.name);
    const file = await writeToFile(handle, await this.#createFile(snapshot, includesPhotos));
    this.#markSaved(snapshot, {
      file: { handle, modifiedAt: file.lastModified },
      includesPhotos,
    });
    this.#notices.show(translate('treeExport.savedTo', { file: handle.name }));
  }

  async #createFile(snapshot: Snapshot, includesPhotos: boolean): Promise<Blob> {
    const now = new Date();
    const records = stampHeader(snapshot.records, now);
    if (!includesPhotos) return this.#toFile(records);
    return this.#pack(snapshot.title, records, await this.#photos.readAll(snapshot.treeId), now);
  }

  async #pack(
    title: string,
    records: GedcomRecords,
    photos: readonly PhotoFile[],
    now: Date,
  ): Promise<Blob> {
    const { packTree } = await import('../tree-package/functions');
    return packTree(records, photos, fileNameFor(title, '.ged'), now);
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
