import { Injectable, computed, inject } from '@angular/core';
import { findHomeCountry } from '../family-places/functions';
import { Person } from '../family-tree/models';
import { PlaceNames } from '../gazetteer/place-names';
import { HistoryFiles } from '../place-history/history-files';
import { TreeStore } from '../tree-store/tree-store';
import { listChapters } from './functions';
import { Chapter } from './models';

@Injectable({ providedIn: 'root' })
export class LifeChapters {
  readonly #history = inject(HistoryFiles);
  readonly #names = inject(PlaceNames);
  readonly #store = inject(TreeStore);

  readonly hasFailed = computed(() => this.#names.hasFailed() || this.#history.hasFailed());

  readonly #homeCountry = computed(() => {
    const [tree, finder] = [this.#store.tree(), this.#names.finder()];
    return tree && finder && findHomeCountry(tree, finder);
  });

  of(person: Person): readonly Chapter[] | undefined {
    const [tree, finder, history] = [
      this.#store.tree(),
      this.#names.finder(),
      this.#history.finder(),
    ];
    if (!tree || !finder || !history) return undefined;
    return listChapters(tree, person, {
      finder,
      history,
      homeCountry: this.#homeCountry(),
      thisYear: new Date().getFullYear(),
    });
  }

  retry(): void {
    this.#names.retry();
    this.#history.retry();
  }
}
