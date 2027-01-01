import {
  Injectable,
  computed,
  effect,
  inject,
  linkedSignal,
  resource,
  signal,
  untracked,
} from '@angular/core';
import { dateChanges } from '../change-dates/functions';
import { buildFamilyTree } from '../family-tree/functions';
import { areSameRecords, parseRecords, writeGedcom } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { translate } from '../language/functions';
import { Notices } from '../notices/notices';
import { hasUnsavedChanges, hasUnsavedPhotos } from '../tree-archive/functions';
import { LinkedFile, OpenedTree, StoredTree } from '../tree-archive/models';
import { TreeArchive } from '../tree-archive/tree-archive';
import { RecordChange } from '../tree-editing/types';
import { TreeRoute } from '../tree-route/tree-route';
import { advance, startHistory, stepBack, stepForward, timeAfter } from './functions';
import { History, SavedFile } from './models';

@Injectable({ providedIn: 'root' })
export class TreeDocument {
  readonly #archive = inject(TreeArchive);
  readonly #notices = inject(Notices);
  readonly #route = inject(TreeRoute);

  readonly #opened = resource({
    params: () => this.#route.treeId(),
    loader: ({ params }) => this.#archive.read(params),
  });
  readonly #loaded = computed<OpenedTree | undefined>(() =>
    this.#opened.hasValue() ? this.#opened.value() : undefined,
  );
  readonly #history = linkedSignal<History | undefined>(() => {
    const opened = this.#loaded();
    return opened && startHistory(opened.records ?? parseRecords(opened.gedcom));
  });
  readonly #entry = linkedSignal<StoredTree | undefined>(() => this.#loaded()?.entry);
  readonly #hasSaveFailed = signal(false);
  #savedVersions = new WeakSet<GedcomRecords>();
  #saving: Promise<void> = Promise.resolve();
  #isSaveQueued = false;

  readonly entry = this.#entry.asReadonly();
  readonly records = computed(() => this.#history()?.present ?? []);
  readonly versions = computed(() => {
    const history = this.#history();
    return history ? [...history.past, history.present] : [];
  });
  readonly undoneVersion = computed(() => this.#history()?.future[0]);
  readonly tree = computed(() => {
    const history = this.#history();
    return history && buildFamilyTree(history.present);
  });
  readonly isMissing = computed(() => {
    const status = this.#opened.status();
    return status === 'error' || (status === 'resolved' && !this.#loaded());
  });
  readonly hasSaveFailed = this.#hasSaveFailed.asReadonly();
  readonly hasUnsavedChanges = computed(() => {
    const entry = this.#entry();
    return entry !== undefined && hasUnsavedChanges(entry);
  });
  readonly hasUnsavedPhotos = computed(() => {
    const entry = this.#entry();
    return entry !== undefined && hasUnsavedPhotos(entry);
  });
  readonly canUndo = computed(() => (this.#history()?.past.length ?? 0) > 0);
  readonly canRedo = computed(() => (this.#history()?.future.length ?? 0) > 0);

  constructor() {
    effect(() => {
      const opened = this.#loaded();
      this.#savedVersions = new WeakSet(
        opened && !hasUnsavedChanges(opened.entry) ? [untracked(this.records)] : [],
      );
    });
    effect(() => {
      const change = this.#archive.lastChange();
      if (change && change.treeId === untracked(this.#route.treeId)) this.#opened.reload();
    });
  }

  edit(description: string, change: RecordChange): void {
    const history = this.#history();
    if (!history) return;
    const next = change(history.present);
    if (areSameRecords(next, history.present)) return;
    this.#move(advance(history, dateChanges(history.present, next, new Date())));
    this.#notices.show(description, translate('common.undo'), () => this.undo());
  }

  prefer(description: string, change: RecordChange): void {
    const present = this.records();
    this.edit(description, (records) => {
      const next = change(records);
      if (this.#savedVersions.has(present)) this.#savedVersions.add(next);
      return next;
    });
  }

  undo(): void {
    const history = this.#history();
    if (!history || !this.canUndo()) return;
    this.#move(stepBack(history));
    this.#notices.show(translate('treeDocument.undone'), translate('common.redo'), () =>
      this.redo(),
    );
  }

  redo(): void {
    const history = this.#history();
    if (!history || !this.canRedo()) return;
    this.#move(stepForward(history));
    this.#notices.close();
  }

  rename(title: string): void {
    this.#updateEntry({ title });
  }

  // The tree can change, or another one be opened, while a file is written.
  markSaved({ treeId, records, file, includesPhotos }: SavedFile): void {
    const entry = this.#entry();
    if (!treeId || entry?.id !== treeId) return;
    const isCurrent = this.records() === records;
    this.#savedVersions = new WeakSet(isCurrent ? [records] : []);
    this.#updateEntry({
      ...(isCurrent && { keptAt: timeAfter(entry.changedAt) }),
      ...(isCurrent && includesPhotos && { photosKeptAt: timeAfter(entry.photosChangedAt) }),
      // The file holds something else than what is here now, also when that was saved before.
      ...(!isCurrent && file && { changedAt: timeAfter(entry.keptAt, entry.changedAt) }),
      ...(file && { file, fileName: file.handle.name }),
    });
  }

  // Waits until the latest change is in the browser's storage.
  stored(): Promise<void> {
    return this.#saving;
  }

  markPhotosChanged(): void {
    const { photosKeptAt, photosChangedAt } = this.#entry() ?? {};
    this.#updateEntry({ photosChangedAt: timeAfter(photosKeptAt, photosChangedAt) });
  }

  replaceWith(records: GedcomRecords, file: LinkedFile, includesPhotos: boolean): void {
    const history = this.#history();
    if (!history) return;
    this.#savedVersions = new WeakSet([records]);
    this.#history.set(advance(history, records));
    const entry = this.#entry();
    const now = timeAfter(entry?.changedAt, entry?.keptAt);
    this.#updateEntry({
      file,
      changedAt: now,
      keptAt: now,
      ...(includesPhotos && { photosKeptAt: timeAfter(entry?.photosChangedAt) }),
    });
  }

  #move(history: History): void {
    this.#history.set(history);
    const { keptAt = 0, changedAt } = this.#entry() ?? {};
    const isSaved = this.#savedVersions.has(history.present);
    this.#updateEntry({ changedAt: isSaved ? keptAt : timeAfter(keptAt, changedAt) });
  }

  #updateEntry(change: Partial<StoredTree>): void {
    const entry = this.#entry();
    if (!entry) return;
    this.#entry.set({ ...entry, ...change, peopleCount: this.tree()?.people.size ?? 0 });
    this.#queueSave();
  }

  #queueSave(): void {
    if (this.#isSaveQueued) return;
    this.#isSaveQueued = true;
    this.#saving = this.#saving.then(async () => {
      this.#isSaveQueued = false;
      const entry = this.#entry();
      if (!entry) return;
      try {
        const records = this.records();
        await this.#archive.save(entry, { gedcom: writeGedcom(records), records });
        this.#hasSaveFailed.set(false);
      } catch {
        this.#hasSaveFailed.set(true);
      }
    });
  }
}
