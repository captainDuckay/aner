import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { Person } from '../family-tree/models';
import { Translate } from '../language/translate';
import { StartChoice } from '../start-choice/start-choice';
import { normaliseForSearch } from '../text/functions';
import { TreeStore } from '../tree-store/tree-store';

const mostResults = 6;

@Component({
  selector: 'app-relative-picker',
  imports: [FormField, StartChoice, Translate],
  templateUrl: './relative-picker.html',
  styleUrl: './relative-picker.scss',
})
export class RelativePicker {
  readonly people = input.required<readonly Person[]>();
  readonly pick = output<Person>();

  protected readonly store = inject(TreeStore);
  protected readonly search = form(signal({ query: '' }));
  protected readonly results = computed(() => {
    const words = normaliseForSearch(this.search.query().value()).split(/\s+/).filter(Boolean);
    return this.people()
      .filter(({ searchText }) => words.every((word) => searchText.includes(word)))
      .slice(0, mostResults);
  });
}
