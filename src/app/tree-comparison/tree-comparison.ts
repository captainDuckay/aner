import { Injectable, computed, inject, linkedSignal, signal } from '@angular/core';
import { compareTrees } from '../comparison/functions';
import { Comparison, Difference } from '../comparison/models';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { ancestorsOf } from '../kinship/functions';
import { translate } from '../language/functions';
import { Notices } from '../notices/notices';
import { isSamePhoto } from '../photo-archive/functions';
import { PhotoSource, StoredPhoto } from '../photo-archive/models';
import { PhotoArchive } from '../photo-archive/photo-archive';
import { listFiles, nameNewFile } from '../photos/functions';
import { Photos } from '../photos/photos';
import { titleFromFileName } from '../tree-archive/functions';
import { StoredTree } from '../tree-archive/models';
import { TreeArchive } from '../tree-archive/tree-archive';
import { TreeDocument } from '../tree-document/tree-document';
import { EditTree, RecordChange } from '../tree-editing/types';
import { readFile } from '../tree-import/functions';
import { ImportProblem } from '../tree-import/models';
import { takeDifferences, takePeople } from '../tree-merging/functions';
import { moveFiles } from '../tree-package/functions';
import { TreeRoute } from '../tree-route/tree-route';
import { TreeStore } from '../tree-store/tree-store';
import { OtherTree } from './models';

@Injectable({ providedIn: 'root' })
export class TreeComparison {
  readonly #archive = inject(TreeArchive);
  readonly #document = inject(TreeDocument);
  readonly #notices = inject(Notices);
  readonly #photoArchive = inject(PhotoArchive);
  readonly #photos = inject(Photos);
  readonly #route = inject(TreeRoute);
  readonly #store = inject(TreeStore);

  readonly #other = linkedSignal<string | undefined, OtherTree | undefined>({
    source: this.#route.treeId,
    computation: () => undefined,
  });
  readonly #settled = linkedSignal<OtherTree | undefined, ReadonlySet<string>>({
    source: this.#other,
    computation: () => new Set(),
  });
  readonly #isReading = signal(false);
  #lastReading = 0;
  readonly #problem = linkedSignal<string | undefined, ImportProblem | undefined>({
    source: this.#route.treeId,
    computation: () => undefined,
  });

  readonly #edit: EditTree = (description, change) => this.#document.edit(description, change);

  readonly title = computed(() => this.#other()?.title);
  readonly isReading = this.#isReading.asReadonly();
  readonly problem = this.#problem.asReadonly();

  readonly #lineIds = computed(() => {
    const [tree, start] = [this.#store.tree(), this.#store.startPerson()];
    const line = tree && start ? ancestorsOf(tree, start) : [];
    return new Set(line.map(({ person }) => person.id));
  });
  readonly comparison = computed<Comparison | undefined>(() => {
    const [mine, other] = [this.#store.tree(), this.#other()];
    if (!mine || !other) return undefined;
    const photos = new Set(other.photos.map(({ file }) => file));
    return compareTrees(mine, other.tree, this.#lineIds(), photos);
  });
  readonly details = computed(() => {
    const settled = this.#settled();
    return (this.comparison()?.details ?? []).flatMap(({ person, differences }) => {
      const open = differences.filter(({ key }) => !settled.has(key));
      return open.length > 0 ? [{ person, differences: open }] : [];
    });
  });

  async openFile(file: File): Promise<void> {
    await this.#read(file.name, async () => {
      const read = await readFile(file, this.#route.treeId());
      if ('advice' in read) return read;
      return this.#prepare(titleFromFileName(file.name), read.content.records, read.photos);
    });
  }

  async openStored({ id, title }: StoredTree): Promise<void> {
    await this.#read(title, async () => {
      const [opened, files] = await Promise.all([
        this.#archive.read(id),
        this.#photoArchive.list(id),
      ]);
      const photos = files.map((file) => ({ file, read: () => this.#readPhoto(id, file) }));
      const records = opened?.records ?? parseRecords(opened?.gedcom ?? '');
      return this.#prepare(title, records, photos);
    });
  }

  close(): void {
    this.#other.set(undefined);
  }

  // Says if it was taken. There may be no room for the photos, or the tree changes meanwhile.
  async take(
    description: string,
    differences: readonly Difference[],
    edit = this.#edit,
  ): Promise<boolean> {
    const [other, pairs] = [this.#other(), this.comparison()?.pairs];
    if (!other || !pairs) return false;
    return this.#change(
      description,
      (records) => takeDifferences(records, other.records, pairs, differences),
      edit,
    );
  }

  async takePeople(
    description: string,
    personIds: readonly string[],
    edit = this.#edit,
  ): Promise<boolean> {
    const [other, pairs] = [this.#other(), this.comparison()?.pairs];
    if (!other || !pairs) return false;
    return this.#change(
      description,
      (records) => takePeople(records, other.records, pairs, personIds),
      edit,
    );
  }

  settle({ key }: Difference): void {
    this.#settled.update((settled) => new Set([...settled, key]));
  }

  async #read(name: string, read: () => Promise<OtherTree | ImportProblem>): Promise<void> {
    const treeId = this.#route.treeId();
    const reading = ++this.#lastReading;
    const isWanted = () => reading === this.#lastReading && treeId === this.#route.treeId();
    this.#problem.set(undefined);
    this.#isReading.set(true);
    try {
      const result = await read();
      if (!isWanted()) return;
      if ('advice' in result) this.#problem.set(result);
      else this.#other.set(result);
    } catch {
      if (!isWanted()) return;
      this.#problem.set({
        title: translate('treeComparison.couldNotBeOpened', { name }),
        advice: translate('treeComparison.checkThatItIsStill'),
      });
    } finally {
      if (reading === this.#lastReading) this.#isReading.set(false);
    }
  }

  // Both trees may have a photo with the same file name. Only another picture needs a new one.
  async #prepare(
    title: string,
    records: GedcomRecords,
    photos: readonly PhotoSource[],
  ): Promise<OtherTree> {
    const treeId = this.#route.treeId() ?? '';
    const stored = this.#photos.stored();
    const taken = new Set([...stored, ...photos.map(({ file }) => file)]);
    const newNames = new Map<string, string>();
    for (const photo of photos.filter(({ file }) => stored.has(file))) {
      const [their, my] = await Promise.all([
        photo.read(),
        this.#photoArchive.read(treeId, photo.file),
      ]);
      if (isSamePhoto(their, my)) continue;
      const name = nameNewFile(photo.file, taken);
      taken.add(name);
      newNames.set(photo.file, name);
    }
    const renamed = records.map((record) => moveFiles(record, newNames));
    return {
      title,
      records: renamed,
      tree: buildFamilyTree(renamed),
      photos: photos.map((photo) => ({ ...photo, file: newNames.get(photo.file) ?? photo.file })),
    };
  }

  async #readPhoto(treeId: string, file: string): Promise<StoredPhoto> {
    const photo = await this.#photoArchive.read(treeId, file);
    if (!photo) throw new Error(`${file} is not in this browser any more`);
    return photo;
  }

  async #change(description: string, change: RecordChange, edit: EditTree): Promise<boolean> {
    const [records, other] = [this.#document.records(), this.#other()];
    const wanted = new Set(listFiles(change(records)));
    const stored = this.#photos.stored();
    const photos = (other?.photos ?? []).filter(
      ({ file }) => wanted.has(file) && !stored.has(file),
    );
    try {
      if (photos.length > 0) await this.#photos.keep(photos);
    } catch {
      this.#notices.show(translate('treeComparison.thisBrowserHasNoRoom'));
      return false;
    }
    if (this.#document.records() !== records || this.#other() !== other) {
      this.#notices.show(translate('photoImport.treeHasChanged'));
      return false;
    }
    edit(description, change);
    if (photos.length > 0) this.#document.markPhotosChanged();
    return true;
  }
}
