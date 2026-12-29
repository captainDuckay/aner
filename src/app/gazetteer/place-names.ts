import { Injectable, computed, resource } from '@angular/core';
import { fetchData } from '../data-files/functions';
import { mapFolder } from '../world-map/constants';
import { createPlaceFinder } from './functions';
import { Gazetteer } from './models';

@Injectable({ providedIn: 'root' })
export class PlaceNames {
  readonly #places = resource({
    loader: () => fetchData<Gazetteer>(`${mapFolder}/places.json`),
  });

  readonly hasFailed = computed(() => this.#places.error() !== undefined);
  readonly finder = computed(() =>
    this.#places.hasValue() ? createPlaceFinder(this.#places.value()) : undefined,
  );

  retry(): void {
    this.#places.reload();
  }
}
