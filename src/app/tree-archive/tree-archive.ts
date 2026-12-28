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
import { ArchiveChange, OpenedTree, SavedTree, TreeContent } from './models';

const settle = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const complete = (transaction: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });

const openDatabase = (): Promise<IDBDatabase> => {
  const request = indexedDB.open(databaseName, databaseVersion);
  request.onupgradeneeded = () => {
    request.result.createObjectStore(entryStore, { keyPath: 'id' });
    request.result.createObjectStore(contentStore);
  };
  return settle(request);
};

@Injectable({ providedIn: 'root' })
export class TreeArchive {
  readonly #channel = new BroadcastChannel(changeChannel);
  #database: Promise<IDBDatabase> | undefined;
  #latest: TreeContent | undefined;

  readonly #lastChange = signal<ArchiveChange | undefined>(undefined);
  readonly lastChange = this.#lastChange.asReadonly();

  readonly #trees = resource({ loader: () => this.list() });
  readonly savedTrees = computed(() => {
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

  async list(): Promise<readonly SavedTree[]> {
    const transaction = await this.#begin('readonly');
    const trees = await settle<SavedTree[]>(transaction.objectStore(entryStore).getAll());
    if (trees.length > 0) localStorage.setItem(returningKey, 'yes');
    else localStorage.removeItem(returningKey);
    return trees.sort((a, b) => b.changedAt - a.changedAt);
  }

  async read(id: string): Promise<OpenedTree | undefined> {
    const transaction = await this.#begin('readonly');
    const [entry, gedcom] = await Promise.all([
      settle<SavedTree | undefined>(transaction.objectStore(entryStore).get(id)),
      settle<string | undefined>(transaction.objectStore(contentStore).get(id)),
    ]);
    if (!entry || gedcom === undefined) return undefined;
    return { entry, gedcom, records: this.#handOver(gedcom) };
  }

  async save(entry: SavedTree, content?: TreeContent): Promise<void> {
    const transaction = await this.#begin('readwrite');
    transaction.objectStore(entryStore).put(entry);
    if (content) transaction.objectStore(contentStore).put(content.gedcom, entry.id);
    await complete(transaction);
    this.#latest = content;
    this.#announce({ treeId: entry.id, isRemoved: false });
  }

  async remove(id: string): Promise<void> {
    const transaction = await this.#begin('readwrite');
    transaction.objectStore(entryStore).delete(id);
    transaction.objectStore(contentStore).delete(id);
    await complete(transaction);
    this.#announce({ treeId: id, isRemoved: true });
  }

  #handOver(gedcom: string): GedcomRecords | undefined {
    const latest = this.#latest;
    this.#latest = undefined;
    return latest?.gedcom === gedcom ? latest.records : undefined;
  }

  async #begin(mode: IDBTransactionMode): Promise<IDBTransaction> {
    this.#database ??= openDatabase();
    return (await this.#database).transaction([entryStore, contentStore], mode);
  }

  #announce(change: ArchiveChange): void {
    this.#trees.reload();
    this.#channel.postMessage(change);
  }
}
