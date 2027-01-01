import { Injectable, computed, inject, signal } from '@angular/core';
import { PlannedChange } from '../agent-changes/models';
import { GedcomRecords } from '../gedcom/types';
import { translate } from '../language/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeRoute } from '../tree-route/tree-route';
import { Notices } from '../notices/notices';
import { AgentEntry, Rename } from './models';

const describeRename = ({ title }: Rename): AgentEntry => ({
  personId: undefined,
  description: translate('agentLog.renamedTree', { title }),
});

const tellAgentDid = (what: string): string => translate('agentLog.agentDid', { what });

@Injectable({ providedIn: 'root' })
export class AgentLog {
  readonly #document = inject(TreeDocument);
  readonly #made = new WeakMap<GedcomRecords, AgentEntry>();
  readonly #notices = inject(Notices);
  readonly #renames = signal<readonly Rename[]>([]);
  readonly #route = inject(TreeRoute);
  #undoneRenames: readonly Rename[] = [];
  readonly #usedTreeIds = signal<readonly (string | undefined)[]>([]);

  readonly hasUsedTree = computed(() => this.#usedTreeIds().includes(this.#route.treeId()));
  readonly entries = computed(() =>
    this.#document
      .versions()
      .flatMap((records) => [
        this.#made.get(records),
        ...this.#renames()
          .filter(({ at }) => at === records)
          .map(describeRename),
      ])
      .filter((entry) => entry !== undefined),
  );
  readonly #lastRename = computed(() => {
    const rename = this.#renames().findLast(({ at }) => at === this.#document.records());
    return rename?.title === this.#document.entry()?.title ? rename : undefined;
  });
  // Undo goes one step back at a time, so it must not reach what the person has done since.
  readonly canUndo = computed(
    () =>
      this.#lastRename() !== undefined ||
      (this.#document.canUndo() && this.#made.has(this.#document.records())),
  );

  noteUse(): void {
    const treeId = this.#route.treeId();
    if (treeId && !this.hasUsedTree()) this.#usedTreeIds.update((ids) => [...ids, treeId]);
  }

  // Says if there was anything to change.
  edit({ description, change, personId, isPreference }: PlannedChange): boolean {
    const before = this.#document.records();
    const told = tellAgentDid(description);
    if (isPreference) this.#document.prefer(told, change);
    else this.#document.edit(told, change);
    const after = this.#document.records();
    if (after === before) return false;
    this.#undoneRenames = [];
    this.#made.set(after, { personId, description });
    return true;
  }

  rename(title: string): void {
    const before = this.#document.entry()?.title ?? '';
    if (title === before) return;
    this.#undoneRenames = [];
    this.#rename({ at: this.#document.records(), before, title });
  }

  undo(): AgentEntry | undefined {
    const rename = this.#lastRename();
    if (rename) {
      this.#undoRename(rename);
      return describeRename(rename);
    }
    if (!this.canUndo()) return undefined;
    const entry = this.#made.get(this.#document.records());
    this.#document.undo();
    return entry;
  }

  undoAll(): void {
    while (this.undo());
  }

  redo(): AgentEntry | undefined {
    const rename = this.#undoneRenames.at(-1);
    const isNext =
      rename?.at === this.#document.records() && rename.before === this.#document.entry()?.title;
    if (rename && isNext) {
      this.#undoneRenames = this.#undoneRenames.slice(0, -1);
      this.#rename(rename);
      return describeRename(rename);
    }
    const next = this.#document.undoneVersion();
    const entry = next && this.#made.get(next);
    if (entry) this.#document.redo();
    return entry;
  }

  #rename(rename: Rename): void {
    this.#document.rename(rename.title);
    this.#renames.update((renames) => [...renames, rename]);
    this.#notices.show(
      tellAgentDid(describeRename(rename).description),
      translate('common.undo'),
      () => {
        if (this.#lastRename() === rename) this.#undoRename(rename);
      },
    );
  }

  #undoRename(rename: Rename): void {
    this.#document.rename(rename.before);
    this.#renames.update((renames) => renames.filter((other) => other !== rename));
    this.#undoneRenames = [...this.#undoneRenames, rename];
    this.#notices.close();
  }
}
