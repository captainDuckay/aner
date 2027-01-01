import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { BackedUpTree } from '../backup/models';
import { findFilePickers, isCancelled, treeFileTypes } from '../file-access/functions';
import { currentLanguage, currentLocale, joinInWords, translate } from '../language/functions';
import { Notices } from '../notices/notices';
import { PhotoArchive } from '../photo-archive/photo-archive';
import { titleFromFileName } from '../tree-archive/functions';
import { StoredTree } from '../tree-archive/models';
import { TreeArchive } from '../tree-archive/tree-archive';
import { defaultView, startPersonAlias } from '../tree-route/constants';
import { examples } from './constants';
import { ImportProblem, ReadFile, ReadTree, TreeSource } from './models';
import { ExampleName } from './types';

const loadReader = () => import('./functions');

const firstChart = `${defaultView}/${startPersonAlias}`;

@Injectable({ providedIn: 'root' })
export class TreeImport {
  readonly #archive = inject(TreeArchive);
  readonly #notices = inject(Notices);
  readonly #photos = inject(PhotoArchive);
  readonly #router = inject(Router);

  readonly #problem = signal<ImportProblem | undefined>(undefined);
  readonly problem = this.#problem.asReadonly();
  readonly #isReading = signal(false);
  readonly isReading = this.#isReading.asReadonly();

  readonly canPick = findFilePickers() !== undefined;

  async pick(): Promise<void> {
    try {
      const [handle] =
        (await findFilePickers()?.showOpenFilePicker({ types: treeFileTypes() })) ?? [];
      if (handle) await this.open(await handle.getFile(), handle);
    } catch (error) {
      if (!isCancelled(error)) throw error;
    }
  }

  async open(file: File, handle?: FileSystemFileHandle): Promise<void> {
    if (this.#isReading()) return;
    this.#problem.set(undefined);
    this.#isReading.set(true);
    try {
      const opened = handle && (await this.#findOpened(handle));
      if (opened) {
        await this.#router.navigateByUrl(`/tree/${opened.id}`);
        return;
      }
      const { readTrees } = await loadReader();
      const read = await readTrees(file);
      if ('advice' in read) {
        this.#problem.set(read);
        return;
      }
      const isAlone = read.trees.length === 1 && read.damagedTrees.length === 0;
      const source = {
        title: titleFromFileName(file.name),
        fileName: file.name,
        file: isAlone && handle ? { handle, modifiedAt: file.lastModified } : undefined,
      };
      const addresses: string[] = [];
      for (const tree of read.trees) {
        const { original } = tree;
        addresses.push(
          await (original ? this.#restore(tree, original, source) : this.#keep(tree, source)),
        );
      }
      await this.#router.navigateByUrl(isAlone ? addresses[0] : '/');
      this.#tellAbout(read);
    } catch {
      this.#problem.set({
        title: translate('treeImport.couldNotBeOpened', { file: file.name }),
        advice: translate('treeImport.checkThatFileIsStill'),
      });
    } finally {
      this.#isReading.set(false);
    }
  }

  async openExample(name: ExampleName = 'linden'): Promise<string> {
    const { fileNames, title, hasSeveralFamilies, isMadeHere } = examples[name];
    const [exampleTitle, fileName] = [translate(title), fileNames[currentLanguage()]];
    const saved = (await this.#archive.list()).find(
      (tree) => Object.values(fileNames).includes(tree.fileName) || tree.title === exampleTitle,
    );
    const view = hasSeveralFamilies ? 'welcome' : firstChart;
    if (saved) return `/tree/${saved.id}/${view}`;
    const read = await (isMadeHere ? this.#makeExample() : this.#fetchExample(fileName));
    const address = await this.#keep(read, { title: exampleTitle, fileName, file: undefined });
    return address.replace(firstChart, view);
  }

  async start(title: string, tree: ReadTree): Promise<void> {
    const source = { title, fileName: '', file: undefined };
    await this.#router.navigateByUrl(await this.#keep(tree, source, false));
  }

  async #makeExample(): Promise<ReadTree> {
    const [{ describeTree }, { writeLargeExample }] = await Promise.all([
      loadReader(),
      import('../large-example/functions'),
    ]);
    return describeTree(writeLargeExample(currentLanguage()));
  }

  async #fetchExample(fileName: string): Promise<ReadTree> {
    const [{ readTree }, response] = await Promise.all([
      loadReader(),
      fetch(`examples/${fileName}`),
    ]);
    const read = readTree(fileName, await response.arrayBuffer());
    if ('advice' in read) throw new Error(read.title);
    return read;
  }

  async #findOpened(handle: FileSystemFileHandle): Promise<StoredTree | undefined> {
    const trees = await this.#archive.list();
    const matches = await Promise.all(
      trees.map(async ({ file }) => (await file?.handle.isSameEntry(handle)) ?? false),
    );
    return trees.find((_, index) => matches[index]);
  }

  // Nothing that is here is ever replaced. A tree that was changed since gets the older one beside it.
  async #restore(
    read: ReadTree,
    { id, title, savedAt, createdAt, changedAt, photosChangedAt }: BackedUpTree,
    source: TreeSource,
  ): Promise<string> {
    const stored = (await this.#archive.list()).find((tree) => tree.id === id);
    if (stored?.changedAt === changedAt && stored.photosChangedAt === photosChangedAt) {
      const files = new Set(await this.#photos.list(id));
      await this.#photos.save(
        id,
        read.photos.filter(({ file }) => !files.has(file)),
      );
      return `/tree/${id}`;
    }
    const day = new Date(savedAt).toLocaleDateString(currentLocale(), { dateStyle: 'medium' });
    return this.#keep(read, {
      ...source,
      title,
      id: stored ? undefined : id,
      // The older one is not linked, or saving it would write over the backup.
      ...(stored && { title: translate('backup.titleFrom', { title, day }), file: undefined }),
      createdAt,
      changedAt,
      photosChangedAt,
    });
  }

  #tellAbout({ trees, damagedTrees }: ReadFile): void {
    const damagedCount = trees.reduce(
      (sum, { original }) => sum + (original?.damagedPhotos.size ?? 0),
      0,
    );
    const texts = [
      trees.length > 1 && translate('counts.treesRestored', { count: trees.length }),
      damagedTrees.length > 0 &&
        translate('backup.treesAreDamaged', { trees: joinInWords(damagedTrees) }),
      damagedCount > 0 && translate('counts.damagedFiles', { count: damagedCount }),
    ].filter((text) => text !== false);
    if (texts.length > 0) this.#notices.show(texts.join(' '));
  }

  async #keep(
    { content, peopleCount, hasStartPerson, photos, original }: ReadTree,
    source: TreeSource,
    isSavedElsewhere = true,
  ): Promise<string> {
    const now = Date.now();
    const id = source.id ?? crypto.randomUUID().slice(0, 8);
    const entry: StoredTree = {
      createdAt: now,
      changedAt: now,
      ...source,
      id,
      peopleCount,
      // The clock of another device can be ahead of this one.
      keptAt: isSavedElsewhere ? Math.max(now, source.changedAt ?? 0) : 0,
      ...(source.photosChangedAt && { photosKeptAt: Math.max(now, source.photosChangedAt) }),
    };
    try {
      if (photos.length > 0) await this.#photos.save(id, photos);
      // Saving into a damaged backup would take away the chance to rescue the rest of it.
      const isDamaged = (original?.damagedPhotos.size ?? 0) > 0;
      await this.#archive.save(isDamaged ? { ...entry, file: undefined } : entry, content);
    } catch (error) {
      await this.#photos.remove(id).catch(() => undefined);
      throw error;
    }
    void navigator.storage?.persist?.();
    return `/tree/${id}/${hasStartPerson ? firstChart : 'welcome'}`;
  }
}
