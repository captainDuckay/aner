import {
  DestroyRef,
  Injectable,
  Injector,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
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
import { isSamePhoto } from '../photo-archive/functions';
import { PhotoFile } from '../photo-archive/models';
import { PhotoArchive } from '../photo-archive/photo-archive';
import { avifType } from '../photo-packing/constants';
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
  readonly #injector = inject(Injector);
  readonly #notices = inject(Notices);
  readonly #photoArchive = inject(PhotoArchive);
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
  readonly #isPacking = signal(false);
  readonly isPacking = this.#isPacking.asReadonly();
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
    if (this.#isPacking()) {
      this.#notices.show(translate('backup.alreadyPacking'));
      return;
    }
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
    if (this.#isPacking()) {
      this.#notices.show(translate('backup.alreadyPacking'));
      return;
    }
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
    if (this.#isPacking()) {
      this.#notices.show(translate('backup.alreadyPacking'));
      return undefined;
    }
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
    const treeId = this.#document.entry()?.id;
    if (!file || !linked || !treeId) return;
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
      const isBackup = isBackupName(file.name);
      await this.#photos.replaceWith(
        read.photos.map((source) => ({
          file: source.file,
          read: async () => {
            const [photo, existing] = await Promise.all([
              source.read(),
              this.#photoArchive.read(treeId, source.file),
            ]);
            if (!photo || (damaged?.has(source.file) && existing)) return undefined;
            // Keep a stored original when a linked backup only has a packed copy of the same photo.
            if (
              isBackup &&
              existing &&
              existing.content.type !== avifType &&
              isSamePhoto(existing, photo)
            ) {
              return undefined;
            }
            return photo;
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
    if (this.#isPacking()) {
      this.#notices.show(translate('backup.alreadyPacking'));
      return;
    }
    const linked = this.#document.entry()?.file;
    this.#newerFile.set(undefined);
    if (linked) await this.#writeTo(linked.handle, false);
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

  async #writeTo(handle: FileSystemFileHandle, checkChanges = true): Promise<void> {
    const includesPhotos = isPackage(handle.name);
    const open = this.#open();
    const linked = this.#document.entry()?.file;
    const content = isBackupName(handle.name)
      ? await this.#packBackup(new Date())
      : await this.#createFile(includesPhotos);
    if (!content) return;
    // Packing a backup can take a while, so check again before writing over a linked file.
    if (checkChanges && linked?.handle === handle) {
      const current = await handle.getFile().catch(() => undefined);
      if (current && current.lastModified > linked.modifiedAt) {
        this.#newerFile.set(current);
        return;
      }
    }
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
    if (this.#isPacking()) return undefined;
    const entry = this.#document.entry();
    if (!entry) return undefined;
    const records = this.#document.records();
    this.#isPacking.set(true);
    const progress = this.#notices.startProgress();
    try {
      const [{ packBackup }, { PhotoPacking }, photos] = await Promise.all([
        import('../backup/functions'),
        import('../photo-packing/photo-packing'),
        this.#photos.readAll(),
      ]);
      const packing = this.#injector.get(PhotoPacking);
      return await packBackup([{ entry, records, photos }], now, {
        packPhoto: async (photo) => {
          const packed = await packing.pack(photo.file, photo.content, photo.checksum);
          return packed.wasPacked
            ? {
                ...photo,
                content: packed.content,
                checksum: packed.checksum,
                original: photo.original ?? {
                  checksum: photo.checksum,
                  size: photo.content.size,
                },
              }
            : photo;
        },
        onProgress: (done, total) =>
          progress.update(done, total, translate('backup.packing', { done, total })),
      });
    } catch {
      this.#notices.show(translate('backup.couldNotBeMade'));
      return undefined;
    } finally {
      progress.finish();
      this.#isPacking.set(false);
    }
  }

  #open() {
    const entry = this.#document.entry();
    return {
      treeId: entry?.id,
      records: this.#document.records(),
      photosChangedAt: entry?.photosChangedAt ?? 0,
    };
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
