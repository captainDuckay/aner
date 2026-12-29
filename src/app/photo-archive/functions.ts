import { complete } from '../indexed-db/functions';
import { photoStore } from './constants';
import { PackedFile } from './models';

const trialKey = ['', ''];

// Safari refuses to store files in a private window, but takes the same content as bytes.
export const canStoreFiles = async (database: IDBDatabase): Promise<boolean> => {
  try {
    const transaction = database.transaction(photoStore, 'readwrite');
    transaction.objectStore(photoStore).put(new Blob(['trial']), trialKey);
    transaction.objectStore(photoStore).delete(trialKey);
    await complete(transaction);
    return true;
  } catch {
    return false;
  }
};

export const packFile = async (file: Blob): Promise<PackedFile> => ({
  bytes: await file.arrayBuffer(),
  type: file.type,
});

export const unpackFile = (file: Blob | PackedFile): Blob =>
  file instanceof Blob ? file : new Blob([file.bytes], { type: file.type });
