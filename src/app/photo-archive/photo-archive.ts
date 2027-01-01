import { Injectable } from '@angular/core';
import { complete, openDatabase, settle } from '../indexed-db/functions';
import {
  databaseName,
  databaseVersion,
  photoStore,
  savedTogether,
  thumbnailStore,
} from './constants';
import { canStoreFiles, packFile, unpackFile } from './functions';
import { KeptPhoto, PackedFile, PhotoFile, PhotoSource, StoredPhoto } from './models';

const everythingIn = (treeId: string): IDBKeyRange => IDBKeyRange.bound([treeId], [treeId, []]);

const everySizeOf = (treeId: string, file: string): IDBKeyRange =>
  IDBKeyRange.bound([treeId, file], [treeId, file, []]);

@Injectable({ providedIn: 'root' })
export class PhotoArchive {
  #database: Promise<IDBDatabase> | undefined;
  #storesFiles: Promise<boolean> | undefined;

  async list(treeId: string): Promise<readonly string[]> {
    const transaction = await this.#begin('readonly');
    const keys = await settle(transaction.objectStore(photoStore).getAllKeys(everythingIn(treeId)));
    return (keys as [string, string][]).map(([, file]) => file);
  }

  async read(treeId: string, file: string): Promise<StoredPhoto | undefined> {
    const transaction = await this.#begin('readonly');
    const photo = await settle<KeptPhoto | undefined>(
      transaction.objectStore(photoStore).get([treeId, file]),
    );
    return photo && { ...photo, content: unpackFile(photo.content) };
  }

  async readAll(treeId: string): Promise<readonly PhotoFile[]> {
    const transaction = await this.#begin('readonly');
    const store = transaction.objectStore(photoStore);
    const [keys, photos] = await Promise.all([
      settle(store.getAllKeys(everythingIn(treeId))),
      settle<KeptPhoto[]>(store.getAll(everythingIn(treeId))),
    ]);
    return photos.map((photo, index) => ({
      ...photo,
      content: unpackFile(photo.content),
      file: (keys[index] as string[])[1],
    }));
  }

  async save(treeId: string, sources: readonly PhotoSource[]): Promise<void> {
    for (let start = 0; start < sources.length; start += savedTogether) {
      const part = sources.slice(start, start + savedTogether);
      const photos = await Promise.all(
        part.map(async (source) => {
          const photo = await source.read();
          return photo && { ...photo, content: await this.#pack(photo.content) };
        }),
      );
      const transaction = await this.#begin('readwrite');
      const thumbnails = transaction.objectStore(thumbnailStore);
      part.forEach(({ file }, index) => {
        const photo = photos[index];
        if (!photo) return;
        transaction.objectStore(photoStore).put({ ...photo, savedAt: Date.now() }, [treeId, file]);
        thumbnails.delete(everySizeOf(treeId, file));
      });
      await complete(transaction);
    }
  }

  async remove(treeId: string, files?: readonly string[]): Promise<void> {
    const transaction = await this.#begin('readwrite');
    const ranges = files ? files.map((file) => everySizeOf(treeId, file)) : [everythingIn(treeId)];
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
    const thumbnail = await settle<Blob | PackedFile | undefined>(
      transaction.objectStore(thumbnailStore).get([...key]),
    );
    return thumbnail && unpackFile(thumbnail);
  }

  async saveThumbnail(key: readonly string[], thumbnail: Blob): Promise<void> {
    const content = await this.#pack(thumbnail);
    const transaction = await this.#begin('readwrite');
    transaction.objectStore(thumbnailStore).put(content, [...key]);
    await complete(transaction);
  }

  async #pack(content: Blob): Promise<Blob | PackedFile> {
    this.#storesFiles ??= this.#open().then(canStoreFiles);
    return (await this.#storesFiles) ? content : packFile(content);
  }

  async #begin(mode: IDBTransactionMode): Promise<IDBTransaction> {
    return (await this.#open()).transaction([photoStore, thumbnailStore], mode);
  }

  #open(): Promise<IDBDatabase> {
    this.#database ??= openDatabase(databaseName, databaseVersion, (database) => {
      database.createObjectStore(photoStore);
      database.createObjectStore(thumbnailStore);
    });
    return this.#database;
  }
}
