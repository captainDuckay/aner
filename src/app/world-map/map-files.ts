import { Injectable, computed, inject, resource } from '@angular/core';
import { fetchData } from '../data-files/functions';
import { PlaceNames } from '../gazetteer/place-names';
import { mapFolder } from './constants';
import { Land } from './models';

@Injectable({ providedIn: 'root' })
export class MapFiles {
  readonly #names = inject(PlaceNames);
  readonly #land = resource({ loader: () => fetchData<Land>(`${mapFolder}/land.json`) });

  readonly hasFailed = computed(() => this.#names.hasFailed() || this.#land.error() !== undefined);
  readonly land = computed(() => (this.#land.hasValue() ? this.#land.value() : undefined));
  readonly finder = this.#names.finder;

  retry(): void {
    this.#land.reload();
    this.#names.retry();
  }
}
