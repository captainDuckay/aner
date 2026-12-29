import { Injectable, computed, resource } from '@angular/core';
import { fetchData } from '../data-files/functions';
import { historyFolder } from './constants';
import { createHistoryFinder } from './functions';
import { PlaceHistory } from './models';

@Injectable({ providedIn: 'root' })
export class HistoryFiles {
  readonly #places = resource({
    loader: () => fetchData<PlaceHistory>(`${historyFolder}/places.json`),
  });

  readonly hasFailed = computed(() => this.#places.error() !== undefined);
  readonly finder = computed(() =>
    this.#places.hasValue() ? createHistoryFinder(this.#places.value()) : undefined,
  );

  retry(): void {
    this.#places.reload();
  }
}
