import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { treeFileTypes } from '../file-access/constants';
import { findFilePickers, isCancelled } from '../file-access/functions';
import { PhotoArchive } from '../photo-archive/photo-archive';
import { titleFromFileName } from '../tree-archive/functions';
import { SavedTree } from '../tree-archive/models';
import { TreeArchive } from '../tree-archive/tree-archive';
import { exampleFile, exampleTitle } from './constants';
import { ImportProblem, ReadTree } from './models';

const loadReader = () => import('./functions');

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
        (await findFilePickers()?.showOpenFilePicker({ types: treeFileTypes })) ?? [];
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
        title: `${file.name} could not be opened`,
        advice: 'Check that the file is still there, and that this browser may store data.',
      });
    } finally {
      this.#isReading.set(false);
    }
  }

  async openExample(): Promise<string> {
    const saved = (await this.#archive.list()).find(({ title }) => title === exampleTitle);
    if (saved) return `/tree/${saved.id}`;
    const [{ readTree }, response] = await Promise.all([loadReader(), fetch(exampleFile)]);
    const read = readTree(exampleFile, await response.arrayBuffer());
    if ('advice' in read) throw new Error(read.title);
    return this.#keep(read, { title: exampleTitle, fileName: '', file: undefined });
  }

  async start(title: string, tree: ReadTree): Promise<void> {
    const source = { title, fileName: '', file: undefined };
    await this.#router.navigateByUrl(await this.#keep(tree, source, false));
  }

  async #findOpened(handle: FileSystemFileHandle): Promise<SavedTree | undefined> {
    const trees = await this.#archive.list();
    const matches = await Promise.all(
      trees.map(async ({ file }) => (await file?.handle.isSameEntry(handle)) ?? false),
    );
    return trees.find((_, index) => matches[index]);
  }

  async #keep(
    { content, peopleCount, hasStartPerson, photos }: ReadTree,
    source: Pick<SavedTree, 'title' | 'fileName' | 'file'>,
    isKeptElsewhere = true,
  ): Promise<string> {
    const now = Date.now();
    const id = crypto.randomUUID().slice(0, 8);
    const entry: SavedTree = {
      ...source,
      id,
      peopleCount,
      createdAt: now,
      changedAt: now,
      keptAt: isKeptElsewhere ? now : 0,
    };
    if (photos.length > 0) await this.#photos.save(id, photos);
    await this.#archive.save(entry, content);
    void navigator.storage?.persist?.();
    return `/tree/${id}/${hasStartPerson ? 'ancestors/start' : 'welcome'}`;
  }
}
