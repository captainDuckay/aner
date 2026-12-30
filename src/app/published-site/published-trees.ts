import { Injectable, inject, signal } from '@angular/core';
import { ArchiveChange, OpenedTree } from '../tree-archive/models';
import { TreeArchive } from '../tree-archive/tree-archive';
import { PublishedFiles } from './published-files';

@Injectable()
export class PublishedTrees implements Pick<TreeArchive, 'lastChange' | 'read' | 'save'> {
  readonly #files = inject(PublishedFiles);
  readonly lastChange = signal<ArchiveChange | undefined>(undefined).asReadonly();

  async read(id: string): Promise<OpenedTree | undefined> {
    const site = await this.#files.readSite();
    if (!site) return undefined;
    const { title, publishedAt, gedcom } = site;
    return {
      entry: {
        id,
        title,
        fileName: '',
        peopleCount: 0,
        createdAt: publishedAt,
        changedAt: publishedAt,
        keptAt: publishedAt,
        file: undefined,
      },
      gedcom,
      records: undefined,
    };
  }

  async save(): Promise<void> {
    throw new Error('A published tree cannot be changed');
  }
}
