import { Injectable, computed, resource } from '@angular/core';
import { createPlaceFinder } from '../gazetteer/functions';
import { Gazetteer } from '../gazetteer/models';
import { mapFolder } from './constants';
import { Land } from './models';

const fetchFile = async <T>(name: string): Promise<T> => {
  const answer = await fetch(`${mapFolder}/${name}`);
  if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
  return (await answer.json()) as T;
};

@Injectable({ providedIn: 'root' })
export class MapFiles {
  readonly #land = resource({ loader: () => fetchFile<Land>('land.json') });
  readonly #places = resource({ loader: () => fetchFile<Gazetteer>('places.json') });

  readonly hasFailed = computed(() => Boolean(this.#land.error() ?? this.#places.error()));
  readonly land = computed(() => (this.#land.hasValue() ? this.#land.value() : undefined));
  readonly finder = computed(() =>
    this.#places.hasValue() ? createPlaceFinder(this.#places.value()) : undefined,
  );

  retry(): void {
    this.#land.reload();
    this.#places.reload();
  }
}
