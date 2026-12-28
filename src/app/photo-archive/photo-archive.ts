import { Injectable } from '@angular/core';
import { complete, openDatabase, settle } from '../indexed-db/functions';
import {
  databaseName,
  databaseVersion,
  photoStore,
  savedTogether,
  thumbnailStore,
} from './constants';
import { PhotoFile, PhotoSource, StoredPhoto } from './models';

const everythingIn = (treeId: string): IDBKeyRange => IDBKeyRange.bound([treeId], [treeId, []]);

@Injectable({ providedIn: 'root' })
export class PhotoArchive {
  #database: Promise<IDBDatabase> | undefined;

  async list(treeId: string): Promise<readonly string[]> {
    const transaction = await this.#begin('readonly');
    const keys = await settle(transaction.objectStore(photoStore).getAllKeys(everythingIn(treeId)));
    return (keys as [string, string][]).map(([, file]) => file);
  }

  async read(treeId: string, file: string): Promise<StoredPhoto | undefined> {
    const transaction = await this.#begin('readonly');
    return settle<StoredPhoto | undefined>(transaction.objectStore(photoStore).get([treeId, file]));
  }

  async readAll(treeId: string): Promise<readonly PhotoFile[]> {
    const transaction = await this.#begin('readonly');
    const store = transaction.objectStore(photoStore);
    const [keys, photos] = await Promise.all([
      settle(store.getAllKeys(everythingIn(treeId))),
      settle<StoredPhoto[]>(store.getAll(everythingIn(treeId))),
    ]);
    return photos.map((photo, index) => ({ ...photo, file: (keys[index] as string[])[1] }));
  }

  async save(treeId: string, sources: readonly PhotoSource[]): Promise<void> {
    for (let start = 0; start < sources.length; start += savedTogether) {
      const part = sources.slice(start, start + savedTogether);
      const photos = await Promise.all(part.map((source) => source.read()));
      const transaction = await this.#begin('readwrite');
      part.forEach(({ file }, index) =>
        transaction
          .objectStore(photoStore)
          .put({ ...photos[index], savedAt: Date.now() }, [treeId, file]),
      );
      await complete(transaction);
    }
  }

  async remove(treeId: string, files?: readonly string[]): Promise<void> {
    const transaction = await this.#begin('readwrite');
    const ranges = files
      ? files.map((file) => IDBKeyRange.bound([treeId, file], [treeId, file, []]))
      : [everythingIn(treeId)];
    for (const range of ranges) {
      transaction.objectStore(photoStore).delete(range);
      transaction.objectStore(thumbnailStore).delete(range);
    }
    await complete(transaction);
  }

  async removeOlder(treeId: string, files: readonly string[], than: number): Promise<void> {
    const photos = await Promise.all(files.map((file) => this.read(treeId, file)));
    const older = files.filter((_, index) => (photos[index]?.savedAt ?? than) < than);
    if (older.length > 0) await this.remove(treeId, older);
  }

  async readThumbnail(key: readonly string[]): Promise<Blob | undefined> {
    const transaction = await this.#begin('readonly');
    return settle<Blob | undefined>(transaction.objectStore(thumbnailStore).get([...key]));
  }

  async saveThumbnail(key: readonly string[], thumbnail: Blob): Promise<void> {
    const transaction = await this.#begin('readwrite');
    transaction.objectStore(thumbnailStore).put(thumbnail, [...key]);
    await complete(transaction);
  }

  async #begin(mode: IDBTransactionMode): Promise<IDBTransaction> {
    this.#database ??= openDatabase(databaseName, databaseVersion, (database) => {
      database.createObjectStore(photoStore);
      database.createObjectStore(thumbnailStore);
    });
    return (await this.#database).transaction([photoStore, thumbnailStore], mode);
  }
}
