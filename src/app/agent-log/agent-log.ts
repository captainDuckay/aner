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
  edit({ description, change, personId, isPreference }: PlannedChange): boolean {
    const before = this.#document.records();
    const told = translate('agentLog.agentDid', { what: description });
    if (isPreference) this.#document.prefer(told, change);
    else this.#document.edit(told, change);
    const after = this.#document.records();
    if (after === before) return false;
    this.#made.set(after, { personId, description });
    return true;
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
