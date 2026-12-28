import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { gedcomFileTypes } from '../file-access/constants';
import { findFilePickers, isCancelled } from '../file-access/functions';
import { readGedcom, writeGedcom } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { titleFromFileName } from '../tree-archive/functions';
import { SavedTree } from '../tree-archive/models';
import { TreeArchive } from '../tree-archive/tree-archive';
import { readStartPersonId } from '../tree-editing/functions';
import { exampleFile, exampleTitle } from './constants';
import { findImportProblem } from './functions';
import { ImportProblem } from './models';

@Injectable({ providedIn: 'root' })
export class TreeImport {
  readonly #archive = inject(TreeArchive);
  readonly #router = inject(Router);

  readonly #problem = signal<ImportProblem | undefined>(undefined);
  readonly problem = this.#problem.asReadonly();
  readonly #isReading = signal(false);
  readonly isReading = this.#isReading.asReadonly();

  readonly canPick = findFilePickers() !== undefined;

  async pick(): Promise<void> {
    try {
      const [handle] =
        (await findFilePickers()?.showOpenFilePicker({ types: gedcomFileTypes })) ?? [];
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
      const data = await file.arrayBuffer();
      const records = readGedcom(data);
      const problem = findImportProblem(file.name, data, records);
      if (problem) {
        this.#problem.set(problem);
        return;
      }
      await this.#keep(records, {
        title: titleFromFileName(file.name),
        fileName: file.name,
        file: handle && { handle, modifiedAt: file.lastModified },
      });
    } catch {
      this.#problem.set({
        title: `${file.name} could not be opened`,
        advice: 'Check that the file is still there, and that this browser may store data.',
      });
    } finally {
      this.#isReading.set(false);
    }
  }

  async openExample(): Promise<void> {
    const response = await fetch(exampleFile);
    const records = readGedcom(await response.arrayBuffer());
    await this.#keep(records, { title: exampleTitle, fileName: '', file: undefined });
  }

  async start(title: string, records: GedcomRecords): Promise<void> {
    await this.#keep(records, { title, fileName: '', file: undefined }, false);
  }

  async #findOpened(handle: FileSystemFileHandle): Promise<SavedTree | undefined> {
    const trees = this.#archive.savedTrees() ?? [];
    const matches = await Promise.all(
      trees.map(async ({ file }) => (await file?.handle.isSameEntry(handle)) ?? false),
    );
    return trees.find((_, index) => matches[index]);
  }

  async #keep(
    records: GedcomRecords,
    source: Pick<SavedTree, 'title' | 'fileName' | 'file'>,
    isKeptElsewhere = true,
  ): Promise<void> {
    const now = Date.now();
    const entry: SavedTree = {
      ...source,
      id: crypto.randomUUID().slice(0, 8),
      peopleCount: records.filter(({ tag }) => tag === 'INDI').length,
      createdAt: now,
      changedAt: now,
      keptAt: isKeptElsewhere ? now : 0,
    };
    await this.#archive.save(entry, writeGedcom(records));
    void navigator.storage?.persist?.();
    const page = readStartPersonId(records) ? 'ancestors/start' : 'welcome';
    await this.#router.navigateByUrl(`/tree/${entry.id}/${page}`);
  }
}
