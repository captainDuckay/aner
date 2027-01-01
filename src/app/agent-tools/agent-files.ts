import { Injectable, effect, inject } from '@angular/core';
import { AgentProblem } from '../agent-answers/agent-problem';
import {
  findFile,
  findPage,
  findPerson,
  findReference,
  listPagesWithoutCopy,
} from '../agent-answers/functions';
import { planFile, planHighlights } from '../agent-changes/functions';
import { AgentLog } from '../agent-log/agent-log';
import { Reference } from '../family-tree/models';
import { treeExtensions } from '../file-access/constants';
import { chooseFiles, offerDownload } from '../file-access/functions';
import { translate } from '../language/functions';
import { TranslationKey } from '../language/types';
import { Notices } from '../notices/notices';
import { AddOptions } from '../photo-import/models';
import { PhotoImport } from '../photo-import/photo-import';
import { addableTypes, attachableTypes } from '../photos/constants';
import { baseNameOf } from '../photos/functions';
import { Photos } from '../photos/photos';
import { TreeComparison } from '../tree-comparison/tree-comparison';
import { TreeImport } from '../tree-import/tree-import';
import { TreeRoute } from '../tree-route/tree-route';
import { TreeStore } from '../tree-store/tree-store';
import { AgentTree } from './agent-tree';
import { fileId, fileTarget, highlights, offset, personId, reads, writes } from './constants';
import { describe, readGivenFile } from './functions';
import { FileTarget } from './models';
import { Tool } from './types';

type FileOwner =
  | { readonly personId: string; readonly name: string }
  | { readonly reference: Reference };

const describeOwner = (owner: FileOwner): string => {
  if ('personId' in owner) return owner.personId;
  const { title, page, text, link } = owner.reference;
  return JSON.stringify([title, page, text, link]);
};

// A citation is a place in a list, so another source can have moved there.
const isSameOwner = (owner: FileOwner, other: FileOwner): boolean =>
  describeOwner(owner) === describeOwner(other);

const anyFile = [...addableTypes, ...attachableTypes];

@Injectable({ providedIn: 'root' })
export class AgentFiles {
  readonly #comparison = inject(TreeComparison);
  readonly #current = inject(AgentTree);
  readonly #import = inject(PhotoImport);
  readonly #log = inject(AgentLog);
  readonly #notices = inject(Notices);
  readonly #photos = inject(Photos);
  readonly #route = inject(TreeRoute);
  readonly #store = inject(TreeStore);
  readonly #trees = inject(TreeImport);

  readonly tools: readonly Tool[] = [
    describe({
      name: 'askForFiles',
      title: 'Ask the person for files',
      description:
        'Shows the person a button to choose files from their computer, because a browser only opens files they choose themselves. Ask for a family tree to open, a tree to compare the open one with, the folder with missing photos, or photos, recordings and PDF documents about a person or as the copy of a source. It answers at once. Tell the person to press the button, and read the tree again when they have.',
      annotations: writes,
      inputSchema: {
        type: 'object',
        properties: {
          purpose: {
            type: 'string',
            enum: ['openTree', 'compareTrees', 'findMissingFiles', 'addFiles'],
          },
          ...fileTarget,
        },
        required: ['purpose'],
      },
      execute: ({ purpose, ...target }) => this.#askFor(purpose, target),
    }),
    describe({
      name: 'addFile',
      title: 'Add a photo, a recording or a document',
      description:
        'Adds a file you have to a person, or as the copy of what a source said. JPEG, PNG, WebP, GIF, AVIF, PDF and sound recordings can be added. If the file is on the computer of the person and you cannot read it, use askForFiles.',
      annotations: writes,
      inputSchema: {
        type: 'object',
        properties: {
          ...fileTarget,
          fileName: { type: 'string', description: 'With its ending, such as "wedding-1912.jpg".' },
          content: { type: 'string', description: 'The whole file as base64.' },
          caption: { type: 'string', description: 'Who or what is in it, where and when.' },
        },
        required: ['fileName', 'content'],
      },
      execute: ({ fileName, content, caption, ...target }) =>
        this.#addGiven(readGivenFile(fileName, content), target, caption),
    }),
    describe({
      name: 'updateFile',
      title: 'Describe a file, or make it the main photo',
      description:
        'Changes the caption of a photo, a recording or a document of a person, or makes a photo the one that is shown for them in the charts.',
      annotations: writes,
      inputSchema: {
        type: 'object',
        properties: {
          personId,
          fileId,
          caption: { type: 'string' },
          isMainPhoto: { type: 'boolean', description: 'Only true. Another photo takes over.' },
        },
        required: ['personId', 'fileId'],
      },
      execute: ({ personId: id, fileId: file, ...facts }) =>
        this.#current.change(planFile(this.#current.read(), id, file, facts)),
    }),
    describe({
      name: 'highlightCopy',
      title: 'Highlight the part of a copy that matters',
      description:
        'Marks the copy of a source with a highlighter, underlines, boxes, circles or arrows, at the lines that prove what it is a source for. Use as few as it takes, and choose the shape that fits what it marks. It opens there, also on page 205 of a long PDF. The list replaces the highlights the copy has, and an empty one removes them. Look at the page itself to see where the lines are, and do not guess.',
      annotations: writes,
      inputSchema: {
        type: 'object',
        properties: {
          personId,
          fileId: { type: 'string', description: 'From "copies" of a source in getPerson.' },
          highlights,
        },
        required: ['personId', 'fileId', 'highlights'],
      },
      execute: ({ personId: id, fileId: file, highlights: wanted }) =>
        this.#current.change(planHighlights(this.#current.read(), id, file, wanted)),
    }),
    describe({
      name: 'downloadFile',
      title: 'Download a file',
      description:
        'Downloads one photo, recording, document or copy of a source to the computer of the person, for example so you can read it there.',
      annotations: writes,
      inputSchema: {
        type: 'object',
        properties: { personId, fileId },
        required: ['personId', 'fileId'],
      },
      execute: ({ personId: id, fileId: file }) => this.#download(id, file),
    }),
    describe({
      name: 'listPagesWithoutCopy',
      title: 'List sources that are only on the web',
      description:
        'Lists the web pages that sources in the open tree lead to, where no copy is kept in case the page disappears. Keep one with addFile or askForFiles and the pageId.',
      annotations: reads,
      inputSchema: { type: 'object', properties: { offset } },
      execute: ({ offset: from = 0 }) => listPagesWithoutCopy(this.#current.read(), from),
    }),
  ];

  constructor() {
    effect(() => {
      this.#route.treeId();
      this.#notices.withdraw();
    });
  }

  #askFor(
    purpose: 'openTree' | 'compareTrees' | 'findMissingFiles' | 'addFiles',
    target: FileTarget,
  ) {
    const treeId = this.#route.treeId();
    const ask = {
      openTree: () =>
        this.#ask('agentFiles.asksForTree', 'compareChoices.chooseFile', () => this.#openTree()),
      compareTrees: () => {
        this.#current.read();
        this.#ask('agentFiles.asksForOtherTree', 'compareChoices.chooseFile', () =>
          this.#compareTrees(treeId),
        );
      },
      findMissingFiles: () => {
        this.#current.read();
        if (this.#photos.missing().length === 0) {
          throw new AgentProblem('No photos or documents are missing from the open tree.');
        }
        this.#ask('agentFiles.asksForMissing', 'agentFiles.chooseFolder', async () => {
          const files = await this.#chooseFor(treeId, 'folder');
          if (files.length > 0) await this.#import.findMissing(files);
        });
      },
      addFiles: () => {
        const owner = this.#findOwner(target);
        const [text, name] =
          'reference' in owner
            ? (['agentFiles.asksForCopy', owner.reference.title] as const)
            : (['agentFiles.asksForFiles', owner.name] as const);
        this.#ask(
          text,
          'agentFiles.chooseFiles',
          async () => {
            const files = await this.#chooseFor(treeId, anyFile);
            if (files.length === 0) return;
            const current = this.#findOwner(target);
            if (!isSameOwner(owner, current)) throw new AgentProblem('The source has changed.');
            await this.#add(current, files);
          },
          name,
        );
      },
    };
    ask[purpose]();
    return { asked: 'The person now sees a button to choose the files. Nothing is added yet.' };
  }

  #ask(text: TranslationKey, label: TranslationKey, act: () => Promise<void>, name?: string): void {
    this.#notices.ask(translate(text, { name }), translate(label), () => {
      act().catch((error: unknown) => {
        if (!(error instanceof AgentProblem)) throw error;
        this.#notices.show(translate('photoImport.treeHasChanged'));
      });
    });
  }

  async #openTree(): Promise<void> {
    if (this.#trees.canPick) await this.#trees.pick();
    else {
      const [file] = await chooseFiles(treeExtensions, false);
      if (file) await this.#trees.open(file);
    }
    this.#tell(this.#trees.problem());
  }

  // Another tree can be opened while the person is looking for the file.
  async #chooseFor(
    treeId: string | undefined,
    ...choice: Parameters<typeof chooseFiles>
  ): Promise<readonly File[]> {
    const files = await chooseFiles(...choice);
    if (this.#route.treeId() === treeId) return files;
    throw new AgentProblem('Another tree was opened.');
  }

  async #compareTrees(treeId: string | undefined): Promise<void> {
    const [file] = await this.#chooseFor(treeId, treeExtensions, false);
    if (!file) return;
    await this.#current.goTo(this.#store.linkTo('compare').join('/'));
    await this.#comparison.openFile(file);
    this.#tell(this.#comparison.problem());
  }

  #tell(problem: { readonly title: string; readonly advice: string } | undefined): void {
    if (problem) this.#notices.show(`${problem.title}. ${problem.advice}`);
  }

  #findOwner({ personId: id, eventId, citation, pageId }: FileTarget): FileOwner {
    const open = this.#current.read();
    if (pageId) return { reference: findPage(open, pageId) };
    if (!id) throw new AgentProblem('Give a personId, or a pageId from listPagesWithoutCopy.');
    const person = findPerson(open, id);
    if (citation !== undefined) {
      return { reference: findReference(open, person, citation, eventId) };
    }
    if (eventId) {
      throw new AgentProblem(
        'A file cannot be added to an event itself. Give the citation of one of its sources, or leave out the eventId.',
      );
    }
    return { personId: person.id, name: person.name };
  }

  #add(owner: FileOwner, files: readonly File[], options?: AddOptions): Promise<boolean> {
    return 'reference' in owner
      ? this.#import.keepCopies(owner.reference, files, options)
      : this.#import.addTo(owner.personId, files, options);
  }

  async #addGiven(file: File | undefined, target: FileTarget, caption: string | undefined) {
    const owner = this.#findOwner(target);
    this.#current.checkNobodyIsTyping();
    if (!file) throw new AgentProblem('The content is not base64, or it is empty.');
    const added = { description: '', hasChanged: false };
    await this.#add(owner, [file], {
      title: caption?.trim(),
      edit: (description, change) => {
        this.#current.checkNobodyIsTyping();
        added.description = description;
        added.hasChanged = this.#log.edit({ description, change, personId: target.personId });
      },
    });
    if (added.hasChanged) {
      return { hasChanged: true, done: added.description, personId: target.personId };
    }
    throw new AgentProblem(
      `"${file.name}" could not be added. This browser cannot show it or has no room for it, the source has that copy already, or the tree was changed at the same time. Read the person again, and try a JPEG, a PNG or a PDF.`,
    );
  }

  async #download(id: string, wanted: string) {
    const open = this.#current.read();
    const { file } = findFile(open, findPerson(open, id), wanted).media;
    const content = await this.#photos.read(file);
    if (!content) {
      throw new AgentProblem(
        'That file is not in this browser. If it is missing, use askForFiles with findMissingFiles.',
      );
    }
    offerDownload(baseNameOf(file), content);
    return { downloaded: baseNameOf(file) };
  }
}
