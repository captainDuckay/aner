import { Injectable, Injector, computed, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AgentProblem } from '../agent-answers/agent-problem';
import { OpenTree } from '../agent-answers/models';
import { PlannedChange } from '../agent-changes/models';
import { AgentLog } from '../agent-log/agent-log';
import { Editor } from '../editor/editor';
import { findLivingIds } from '../living/functions';
import { Photos } from '../photos/photos';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeStore } from '../tree-store/tree-store';

const longestWaitMs = 10_000;

@Injectable({ providedIn: 'root' })
export class AgentTree {
  readonly #document = inject(TreeDocument);
  readonly #editor = inject(Editor);
  readonly #injector = inject(Injector);
  readonly #log = inject(AgentLog);
  readonly #photos = inject(Photos);
  readonly #router = inject(Router);
  readonly #store = inject(TreeStore);

  readonly #open = computed<OpenTree | undefined>(() => {
    const tree = this.#document.tree();
    return (
      tree && {
        records: this.#document.records(),
        tree,
        start: this.#store.startPerson(),
        living: findLivingIds(tree, new Date().getFullYear()),
        relationOf: this.#store.relationOf(),
        storedFiles: this.#photos.stored(),
      }
    );
  });

  read(): OpenTree {
    const open = this.#open();
    if (open) return open;
    throw new AgentProblem(
      'No tree is open. Use listTrees and openTree, or startTree to begin a new one.',
    );
  }

  change(plan: PlannedChange) {
    this.checkNobodyIsTyping();
    const hasChanged = this.#log.edit(plan);
    return {
      hasChanged,
      done: hasChanged ? plan.description : 'The tree already said this, so nothing changed.',
      personId: plan.personId,
    };
  }

  rename(title: string): void {
    this.checkNobodyIsTyping();
    this.#log.rename(title);
  }

  async goTo(address: string): Promise<void> {
    this.checkNobodyIsTyping();
    await this.#router.navigateByUrl(address);
  }

  async whenOpen(treeId: string): Promise<void> {
    await this.waitFor(
      () => this.#document.entry()?.id === treeId || undefined,
      this.#document.isMissing,
      `The tree "${treeId}" could not be opened.`,
    );
  }

  async waitFor<Value>(
    read: () => Value | undefined,
    hasFailed: () => boolean,
    problem: string,
  ): Promise<Value> {
    let watcher: ReturnType<typeof effect> | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await new Promise<Value>((resolve, reject) => {
        const fail = () => reject(new AgentProblem(problem));
        timer = setTimeout(fail, longestWaitMs);
        watcher = effect(
          () => {
            const value = read();
            if (value !== undefined) resolve(value);
            else if (hasFailed()) fail();
          },
          { injector: this.#injector },
        );
      });
    } finally {
      clearTimeout(timer);
      watcher?.destroy();
    }
  }

  checkNobodyIsTyping(): void {
    if (!this.#editor.isOpen()) return;
    throw new AgentProblem(
      'The person is filling in a form in Aner. Ask them to save or close it, and try again.',
    );
  }
}
