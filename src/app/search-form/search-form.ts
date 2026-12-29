import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { DateField } from '../date-field/date-field';
import { EditorActions } from '../editor-actions/editor-actions';
import { Editor } from '../editor/editor';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { describeDay } from '../searches/functions';
import { Suggestions } from '../suggestions/suggestions';
import { TreeDocument } from '../tree-document/tree-document';
import { removeChildAt, saveSearch } from '../tree-editing/functions';
import { SearchDraft } from '../tree-editing/models';

@Component({
  selector: 'form[app-search-form]',
  imports: [DateField, EditorActions, FormField, Translate],
  templateUrl: './search-form.html',
  styleUrl: './search-form.scss',
  host: { class: 'editor-form', novalidate: '', '(submit)': 'save($event)' },
})
export class SearchForm {
  readonly personId = input.required<string>();
  readonly index = input.required<number>();

  readonly #document = inject(TreeDocument);
  readonly #editor = inject(Editor);
  protected readonly places = inject(Suggestions).searchedPlaces;

  readonly #person = computed(() => this.#document.tree()?.people.get(this.personId()));
  readonly #draft = linkedSignal<SearchDraft>(() => {
    const search = this.#person()?.searches.find(({ index }) => index === this.index());
    return search
      ? { place: search.place, result: search.result, date: search.date?.text ?? '' }
      : { place: '', result: '', date: describeDay(new Date()) };
  });

  protected readonly fields = form(this.#draft);
  protected readonly name = computed(() => this.#person()?.name);
  protected readonly isNew = computed(() => this.index() < 0);
  protected readonly removeLabel = computed(() =>
    this.isNew() ? '' : translate('searchForm.removeSearch'),
  );

  protected save(event: Event): void {
    event.preventDefault();
    this.#document.edit(translate('searchForm.savedSearch'), (records) =>
      saveSearch(records, this.personId(), this.index(), this.#draft()),
    );
    this.#editor.close();
  }

  protected remove(): void {
    this.#document.edit(translate('searchForm.removedSearch'), (records) =>
      removeChildAt(records, this.personId(), this.index()),
    );
    this.#editor.close();
  }
}
