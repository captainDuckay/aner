import { DestroyRef, Injectable, computed, inject, resource, signal } from '@angular/core';
import {
  changeChannel,
  contentStore,
  databaseName,
  databaseVersion,
  entryStore,
  returningKey,
} from './constants';
import { GedcomRecords } from '../gedcom/types';
import { complete, openDatabase, settle } from '../indexed-db/functions';
import { PhotoArchive } from '../photo-archive/photo-archive';
import { ArchiveChange, OpenedTree, StoredTree, TreeContent } from './models';

@Injectable({ providedIn: 'root' })
export class TreeArchive {
  readonly #channel = new BroadcastChannel(changeChannel);
  readonly #photos = inject(PhotoArchive);
  #database: Promise<IDBDatabase> | undefined;
  #latest: TreeContent | undefined;

  readonly #lastChange = signal<ArchiveChange | undefined>(undefined);
  readonly lastChange = this.#lastChange.asReadonly();

  readonly #trees = resource({ loader: () => this.list() });
  readonly storedTrees = computed(() => {
    if (this.#trees.hasValue()) return this.#trees.value();
    return this.#trees.error() ? [] : undefined;
  });

  constructor() {
    this.#channel.onmessage = ({ data }: MessageEvent<ArchiveChange>) => {
      this.#lastChange.set(data);
      this.#trees.reload();
    };
    inject(DestroyRef).onDestroy(() => this.#channel.close());
  }

  async list(): Promise<readonly StoredTree[]> {
    const transaction = await this.#begin('readonly');
    const trees = await settle<StoredTree[]>(transaction.objectStore(entryStore).getAll());
    if (trees.length > 0) localStorage.setItem(returningKey, 'yes');
    else localStorage.removeItem(returningKey);
    return trees.sort((a, b) => b.changedAt - a.changedAt);
  }

  async read(id: string): Promise<OpenedTree | undefined> {
    const transaction = await this.#begin('readonly');
    const [entry, gedcom] = await Promise.all([
      settle<StoredTree | undefined>(transaction.objectStore(entryStore).get(id)),
      settle<string | undefined>(transaction.objectStore(contentStore).get(id)),
    ]);
    if (!entry || gedcom === undefined) return undefined;
    return { entry, gedcom, records: this.#handOver(gedcom) };
  }

  async save(entry: StoredTree, content?: TreeContent): Promise<void> {
    const transaction = await this.#begin('readwrite');
    transaction.objectStore(entryStore).put(entry);
    if (content) transaction.objectStore(contentStore).put(content.gedcom, entry.id);
    await complete(transaction);
    this.#latest = content;
    this.#announce({ treeId: entry.id, isRemoved: false });
  }

  // Only the time changes, so a tab where the tree is open keeps what it can undo.
  // What was changed after the saved entries were read stays unsaved.
  async markSaved(saved: readonly StoredTree[]): Promise<void> {
    const transaction = await this.#begin('readwrite');
    const store = transaction.objectStore(entryStore);
    for (const { id, changedAt, photosChangedAt = 0 } of saved) {
      const entry = await settle<StoredTree | undefined>(store.get(id));
      if (!entry) continue;
      const keptAt = Math.max(entry.keptAt, changedAt);
      store.put({
        ...entry,
        keptAt,
        photosKeptAt: Math.max(entry.photosKeptAt ?? 0, photosChangedAt),
      });
    }
    await complete(transaction);
    this.#trees.reload();
  }

  async remove(id: string): Promise<void> {
    const transaction = await this.#begin('readwrite');
    transaction.objectStore(entryStore).delete(id);
    transaction.objectStore(contentStore).delete(id);
    await complete(transaction);
    await this.#photos.remove(id);
    this.#announce({ treeId: id, isRemoved: true });
  }

  #handOver(gedcom: string): GedcomRecords | undefined {
    const latest = this.#latest;
    this.#latest = undefined;
    return latest?.gedcom === gedcom ? latest.records : undefined;
  }

  async #begin(mode: IDBTransactionMode): Promise<IDBTransaction> {
    this.#database ??= openDatabase(databaseName, databaseVersion, (database) => {
      database.createObjectStore(entryStore, { keyPath: 'id' });
      database.createObjectStore(contentStore);
    });
    return (await this.#database).transaction([entryStore, contentStore], mode);
  }

  #announce(change: ArchiveChange): void {
    this.#trees.reload();
    this.#channel.postMessage(change);
  }
}
