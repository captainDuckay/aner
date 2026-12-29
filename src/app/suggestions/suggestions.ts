import { Injectable, computed, inject } from '@angular/core';
import { toPlainText, valueOf } from '../gedcom/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { byFrequency } from './functions';

@Injectable({ providedIn: 'root' })
export class Suggestions {
  readonly #document = inject(TreeDocument);

  readonly places = computed(() =>
    byFrequency(
      [...(this.#document.tree()?.people.values() ?? [])].flatMap(({ events }) =>
        events.map(({ place }) => place),
      ),
    ),
  );
  readonly searchedPlaces = computed(() =>
    byFrequency(
      [...(this.#document.tree()?.people.values() ?? [])].flatMap(({ searches }) =>
        searches.map(({ place }) => place),
      ),
    ),
  );
  readonly sources = computed(() =>
    byFrequency(
      this.#document
        .records()
        .flatMap((record) => (record.tag === 'SOUR' ? [toPlainText(valueOf(record, 'TITL'))] : [])),
    ),
  );
}
