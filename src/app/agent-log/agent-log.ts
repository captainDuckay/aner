import { Injectable, computed, inject, signal } from '@angular/core';
import { PlannedChange } from '../agent-changes/models';
import { GedcomRecords } from '../gedcom/types';
import { translate } from '../language/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeRoute } from '../tree-route/tree-route';
import { AgentEntry } from './models';

@Injectable({ providedIn: 'root' })
export class AgentLog {
  readonly #document = inject(TreeDocument);
  readonly #made = new WeakMap<GedcomRecords, AgentEntry>();
  readonly #route = inject(TreeRoute);
  readonly #usedTreeIds = signal<readonly (string | undefined)[]>([]);

  readonly hasUsedTree = computed(() => this.#usedTreeIds().includes(this.#route.treeId()));
  readonly entries = computed(() =>
    this.#document.versions().flatMap((records) => this.#made.get(records) ?? []),
  );
  // Undo goes one step back at a time, so it must not reach what the person has done since.
  readonly canUndo = computed(
    () => this.#document.canUndo() && this.#made.has(this.#document.records()),
  );

  noteUse(): void {
    const treeId = this.#route.treeId();
    if (treeId && !this.hasUsedTree()) this.#usedTreeIds.update((ids) => [...ids, treeId]);
  }

  // Says if there was anything to change.
  edit({ description, change, personId }: PlannedChange): boolean {
    const before = this.#document.records();
    this.#document.edit(translate('agentLog.agentDid', { what: description }), (records) => {
      const next = change(records);
      if (next !== records) this.#made.set(next, { personId, description });
      return next;
    });
    return this.#document.records() !== before;
  }

  undo(): AgentEntry | undefined {
    if (!this.canUndo()) return undefined;
    const entry = this.#made.get(this.#document.records());
    this.#document.undo();
    return entry;
  }

  undoAll(): void {
    while (this.undo());
  }
}
