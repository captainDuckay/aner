import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { gedcomFileTypes } from '../file-access/constants';
import {
  askPermission,
  findFilePickers,
  isCancelled,
  isPermitted,
  offerDownload,
  writeToFile,
} from '../file-access/functions';
import { readGedcom, writeGedcom } from '../gedcom/functions';
import { hideLiving } from '../living/functions';
import { Notices } from '../notices/notices';
import { fileNameFor } from '../tree-archive/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { keepStartPerson, stampHeader } from '../tree-editing/functions';

@Injectable({ providedIn: 'root' })
export class TreeExport {
  readonly #document = inject(TreeDocument);
  readonly #notices = inject(Notices);

  readonly canChooseFile = findFilePickers() !== undefined;
  readonly linkedFileName = computed(() => this.#document.entry()?.file?.handle.name);
  readonly #newerFile = signal<File | undefined>(undefined);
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
    if (!file) return this.canChooseFile ? this.saveAs() : this.download();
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
        suggestedName: this.#fileName(),
        types: gedcomFileTypes,
      });
      if (handle) await this.#writeTo(handle);
    } catch (error) {
      if (!isCancelled(error)) throw error;
    }
  }

  download(): void {
    offerDownload(this.#fileName(), this.#writeAll());
    this.#document.markKept();
    this.#notices.show('Downloaded. Keep the file somewhere safe.');
  }

  downloadWithoutLiving(): void {
    const tree = this.#document.tree();
    if (!tree) return;
    const text = writeGedcom(hideLiving(this.#document.records(), tree, new Date()));
    offerDownload(this.#fileName(' without living people'), text);
    this.#notices.show('Downloaded a copy without details about living people.');
  }

  async useNewerFile(): Promise<void> {
    const [file, linked] = [this.#newerFile(), this.#document.entry()?.file];
    if (!file || !linked) return;
    const records = keepStartPerson(readGedcom(await file.arrayBuffer()), this.#document.records());
    this.#document.replaceWith(records, { ...linked, modifiedAt: file.lastModified });
    this.#newerFile.set(undefined);
    this.#notices.show(`${file.name} was changed by another program. This is the new version.`);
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
    const file = await writeToFile(handle, this.#writeAll());
    this.#document.markKept({ handle, modifiedAt: file.lastModified });
    this.#notices.show(`Saved to ${handle.name}`);
  }

  #writeAll(): string {
    return writeGedcom(stampHeader(this.#document.records(), new Date()));
  }

  #fileName(suffix = ''): string {
    return fileNameFor(`${this.#document.entry()?.title ?? ''}${suffix}`);
  }
}
