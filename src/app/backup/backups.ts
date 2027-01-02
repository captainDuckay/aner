import { Injectable, Injector, inject, signal } from '@angular/core';
import { offerDownload } from '../file-access/functions';
import { translate } from '../language/functions';
import { Notices } from '../notices/notices';
import { PhotoArchive } from '../photo-archive/photo-archive';
import { backupNameFor } from '../tree-archive/functions';
import { StoredTree } from '../tree-archive/models';
import { TreeArchive } from '../tree-archive/tree-archive';
import { TreeToBackUp } from './models';

@Injectable({ providedIn: 'root' })
export class Backups {
  readonly #archive = inject(TreeArchive);
  readonly #injector = inject(Injector);
  readonly #notices = inject(Notices);
  readonly #photos = inject(PhotoArchive);

  readonly #isPacking = signal(false);
  readonly isPacking = this.#isPacking.asReadonly();

  async downloadAll(): Promise<string | undefined> {
    if (this.#isPacking()) {
      this.#notices.show(translate('backup.alreadyPacking'));
      return undefined;
    }
    this.#isPacking.set(true);
    const progress = this.#notices.startProgress();
    try {
      const now = new Date();
      const [entries, { packBackup }, { PhotoPacking }] = await Promise.all([
        this.#archive.list(),
        import('./functions'),
        import('../photo-packing/photo-packing'),
      ]);
      if (entries.length === 0) return undefined;
      const packing = this.#injector.get(PhotoPacking);
      const trees = await Promise.all(entries.map((entry) => this.#read(entry)));
      const name = backupNameFor(translate('yourTrees.yourTrees'), now);
      offerDownload(
        name,
        await packBackup(trees, now, {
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
        }),
      );
      await this.#archive.markSaved(trees.map(({ entry }) => entry));
      this.#notices.show(translate('backup.downloaded'));
      return name;
    } catch {
      this.#notices.show(translate('backup.couldNotBeMade'));
      return undefined;
    } finally {
      progress.finish();
      this.#isPacking.set(false);
    }
  }

  async #read({ id }: StoredTree): Promise<TreeToBackUp> {
    const [opened, { parseRecords }] = await Promise.all([
      this.#archive.read(id),
      import('../gedcom/functions'),
    ]);
    if (!opened) throw new Error('The tree is gone');
    // Photos are stored before the tree that uses them, so reading them last finds them all.
    const photos = await this.#photos.readAll(id);
    return { entry: opened.entry, records: parseRecords(opened.gedcom), photos };
  }
}
