import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { findFilePickers, isCancelled, treeFileTypes } from '../file-access/functions';
import { currentLanguage, translate } from '../language/functions';
import { PhotoArchive } from '../photo-archive/photo-archive';
import { titleFromFileName } from '../tree-archive/functions';
import { StoredTree } from '../tree-archive/models';
import { TreeArchive } from '../tree-archive/tree-archive';
import { defaultView, startPersonAlias } from '../tree-route/constants';
import { examples } from './constants';
import { ImportProblem, ReadTree } from './models';
import { ExampleName } from './types';

const loadReader = () => import('./functions');

const firstChart = `${defaultView}/${startPersonAlias}`;

@Injectable({ providedIn: 'root' })
export class TreeImport {
  readonly #archive = inject(TreeArchive);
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
    this.#problem.set(undefined);
    this.#isReading.set(true);
    try {
      const opened = handle && (await this.#findOpened(handle));
      if (opened) {
        await this.#router.navigateByUrl(`/tree/${opened.id}`);
        return;
      }
      const { readFile } = await loadReader();
      const read = await readFile(file);
      if ('advice' in read) {
        this.#problem.set(read);
        return;
      }
      const address = await this.#keep(read, {
        title: titleFromFileName(file.name),
        fileName: file.name,
        file: handle && { handle, modifiedAt: file.lastModified },
      });
      await this.#router.navigateByUrl(address);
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

  async #keep(
    { content, peopleCount, hasStartPerson, photos }: ReadTree,
    source: Pick<StoredTree, 'title' | 'fileName' | 'file'>,
    isSavedElsewhere = true,
  ): Promise<string> {
    const now = Date.now();
    const id = crypto.randomUUID().slice(0, 8);
    const entry: StoredTree = {
      ...source,
      id,
      peopleCount,
      createdAt: now,
      changedAt: now,
      keptAt: isSavedElsewhere ? now : 0,
    };
    if (photos.length > 0) await this.#photos.save(id, photos);
    await this.#archive.save(entry, content);
    void navigator.storage?.persist?.();
    return `/tree/${id}/${hasStartPerson ? firstChart : 'welcome'}`;
  }
}
