import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { gedcomType } from '../file-access/constants';
import {
  askPermission,
  backupFileTypes,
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
import {
  backupNameFor,
  fileNameFor,
  isBackupName,
  isPackage,
  packageExtension,
} from '../tree-archive/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { keepStartPerson, stampHeader } from '../tree-editing/functions';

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
    const cannotHoldPhotos = this.onlyLacksPhotos() && !isPackage(file?.handle.name ?? '');
    if (!file || cannotHoldPhotos) {
      await (this.canChooseFile ? this.saveAs() : this.download());
      return;
    }
    if (!(await askPermission(file.handle, 'readwrite'))) {
      await this.download();
      return;
    }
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
        types: [
          ...(this.hasPhotos() ? packageFileTypes() : gedcomFileTypes()),
          ...backupFileTypes(),
        ],
      });
      if (handle) await this.#writeTo(handle);
    } catch (error) {
      if (!isCancelled(error)) throw error;
    }
  }

  async download(includesPhotos = this.hasPhotos()): Promise<string> {
    const name = this.#fileName(includesPhotos ? this.#extension() : '.ged');
    const open = this.#open();
    offerDownload(name, await this.#createFile(includesPhotos));
    this.#document.markSaved({ ...open, includesPhotos });
    this.#notices.show(translate('treeExport.downloadedKeepFileSomewhereSafe'));
    return name;
  }

  async downloadBackup(): Promise<string | undefined> {
    const now = new Date();
    const name = backupNameFor(this.#document.entry()?.title ?? '', now);
    const open = this.#open();
    const content = await this.#packBackup(now);
    if (!content) return undefined;
    offerDownload(name, content);
    this.#document.markSaved({ ...open, includesPhotos: true });
    this.#notices.show(translate('backup.downloaded'));
    return name;
  }

  async share(): Promise<void> {
    const includesPhotos = this.hasPhotos();
    const name = this.#fileName(includesPhotos ? this.#extension() : '.ged');
    const content = await this.#createFile(includesPhotos);
    await shareFile(new File([content], name, { type: content.type }));
  }

  async downloadAsVersion7(): Promise<string> {
    const now = new Date();
    const suffix = ' (GEDCOM 7)';
    const [{ upgradeToVersion7 }, { upgradePath }] = await Promise.all([
      import('../gedcom-upgrade/functions'),
      import('../gedcom-upgrade/values'),
    ]);
    const records = stampHeader(upgradeToVersion7(this.#document.records()), now);
    const name = this.#fileName(this.hasPhotos() ? packageExtension(records) : '.ged', suffix);
    if (this.hasPhotos()) {
      const photos = (await this.#photos.readAll()).map((photo) => ({
        ...photo,
        file: upgradePath(photo.file),
      }));
      offerDownload(name, await this.#pack(records, photos, now));
    } else {
      offerDownload(name, this.#toFile(records));
    }
    this.#notices.show(translate('treeExport.downloadedCopyAsVersion7'));
    return name;
  }

  async downloadWithoutPrivate(): Promise<string | undefined> {
    const tree = this.#document.tree();
    if (!tree) return undefined;
    const { leaveOutPrivate } = await import('../publishing/functions');
    const { records } = leaveOutPrivate(this.#document.records(), tree, new Date());
    const name = this.#fileName('.ged', translate('treeExport.withoutPrivatePeople'));
    offerDownload(name, this.#toFile(records));
    this.#notices.show(translate('treeExport.downloadedCopyWithoutDetailsAbout'));
    return name;
  }

  async useNewerFile(): Promise<void> {
    const [file, linked] = [this.#newerFile(), this.#document.entry()?.file];
    if (!file || !linked) return;
    const treeId = this.#document.entry()?.id;
    const isStillOpen = () => this.#document.entry()?.id === treeId;
    const { readOnlyTree } = await import('../tree-import/functions');
    const read = await readOnlyTree(file);
    if (!isStillOpen()) return;
    this.#newerFile.set(undefined);
    if ('advice' in read) {
      this.#notices.show(translate('treeExport.versionHereIsUnchanged', { change: read.title }));
      return;
    }
    const damaged = read.original?.damagedPhotos;
    if (isPackage(file.name)) {
      const stored = this.#photos.stored();
      await this.#photos.replaceWith(
        read.photos.map((source) => ({
          file: source.file,
          read: async () => {
            const photo = await source.read();
            return damaged?.has(source.file) && stored.has(source.file) ? undefined : photo;
          },
        })),
      );
      if (!isStillOpen()) return;
    }
    const records = keepStartPerson(read.content.records, this.#document.records());
    this.#document.replaceWith(
      records,
      { ...linked, modifiedAt: file.lastModified },
      isPackage(file.name) && !damaged?.size,
    );
    this.#notices.show(
      [
        translate('treeExport.wasChangedByAnotherProgram', { file: file.name }),
        ...(damaged?.size ? [translate('counts.damagedFiles', { count: damaged.size })] : []),
      ].join(' '),
    );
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

  async #writeTo(handle: FileSystemFileHandle): Promise<void> {
    const includesPhotos = isPackage(handle.name);
    const open = this.#open();
    const content = isBackupName(handle.name)
      ? await this.#packBackup(new Date())
      : await this.#createFile(includesPhotos);
    if (!content) return;
    const file = await writeToFile(handle, content);
    this.#document.markSaved({
      ...open,
      file: { handle, modifiedAt: file.lastModified },
      includesPhotos,
    });
    this.#notices.show(translate('treeExport.savedTo', { file: handle.name }));
  }

  async #createFile(includesPhotos: boolean): Promise<Blob> {
    const now = new Date();
    const records = stampHeader(this.#document.records(), now);
    if (!includesPhotos) return this.#toFile(records);
    return this.#pack(records, await this.#photos.readAll(), now);
  }

  async #pack(records: GedcomRecords, photos: readonly PhotoFile[], now: Date): Promise<Blob> {
    const { packTree } = await import('../tree-package/functions');
    return packTree(records, photos, this.#fileName('.ged'), now);
  }

  async #packBackup(now: Date): Promise<Blob | undefined> {
    const entry = this.#document.entry();
    if (!entry) return undefined;
    const records = this.#document.records();
    try {
      const [{ packBackup }, photos] = await Promise.all([
        import('../backup/functions'),
        this.#photos.readAll(),
      ]);
      return await packBackup([{ entry, records, photos }], now);
    } catch {
      this.#notices.show(translate('backup.couldNotBeMade'));
      return undefined;
    }
  }

  #open() {
    return { treeId: this.#document.entry()?.id, records: this.#document.records() };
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
