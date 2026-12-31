import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { Editor } from '../editor/editor';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import {
  countRepeatedSources,
  joinRepeatedSources,
  removeUnusedSources,
} from '../source-editing/functions';
import { SourceEntry } from '../source-entry/source-entry';
import { listUnkept } from '../source-copies/functions';
import { filterSources, listSources } from '../sources/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { UnkeptPages } from '../unkept-pages/unkept-pages';

const sourcesPerPage = 40;
const fewSources = 12;

@Component({
  selector: 'app-sources-page',
  imports: [FormField, SourceEntry, Translate, UnkeptPages],
  templateUrl: './sources-page.html',
  styleUrl: './sources-page.scss',
})
export class SourcesPage {
  readonly source = input<string>();

  protected readonly editor = inject(Editor);
  readonly #document = inject(TreeDocument);

  readonly #sources = computed(() => {
    const tree = this.#document.tree();
    return tree ? listSources(this.#document.records(), tree) : [];
  });
  protected readonly search = form(signal({ text: '' }));
  readonly #found = computed(() => filterSources(this.#sources(), this.search.text().value()));
  readonly #limit = linkedSignal({
    source: this.search.text().value,
    computation: () => sourcesPerPage,
  });

  protected readonly hasSources = computed(() => this.#sources().length > 0);
  protected readonly isLong = computed(() => this.#sources().length > fewSources);
  protected readonly sources = computed(() => {
    const wanted = this.#found().findIndex(({ key }) => key === this.source());
    return this.#found().slice(0, Math.max(this.#limit(), wanted + 1));
  });
  protected readonly hiddenCount = computed(() => this.#found().length - this.sources().length);
  protected readonly lead = computed(() =>
    translate('sourcesPage.lead', {
      sources: translate('counts.sources', { count: this.#sources().length }),
    }),
  );
  protected readonly repeated = computed(() => {
    const count = countRepeatedSources(this.#document.records());
    return count > 0 ? translate('counts.repeatedSources', { count }) : '';
  });
  protected readonly unkept = computed(() => {
    const tree = this.#document.tree();
    return tree ? listUnkept(tree) : [];
  });
  protected readonly unused = computed(() => {
    const count = this.#sources().filter(({ isUsed }) => !isUsed).length;
    return count > 0 ? translate('counts.unusedSources', { count }) : '';
  });

  protected showMore(): void {
    this.#limit.update((limit) => limit + sourcesPerPage);
  }

  protected joinRepeated(): void {
    this.#document.edit(translate('sourcesPage.mergedRepeated'), joinRepeatedSources);
  }

  protected removeUnused(): void {
    this.#document.edit(translate('sourcesPage.removedUnused'), (records) =>
      removeUnusedSources(records),
    );
  }
}
