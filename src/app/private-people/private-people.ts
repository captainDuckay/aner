import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { Person } from '../family-tree/models';
import { Translate } from '../language/translate';
import { PersonLink } from '../person-link/person-link';
import { reasonLabels } from '../publishing/constants';
import { PrivatePerson } from '../publishing/models';
import { normaliseForSearch } from '../text/functions';

const peoplePerPage = 12;

@Component({
  selector: 'app-private-people',
  imports: [FormField, PersonLink, Translate],
  templateUrl: './private-people.html',
  styleUrl: './private-people.scss',
})
export class PrivatePeople {
  readonly people = input.required<readonly PrivatePerson[]>();
  readonly release = output<Person>();

  protected readonly reasonLabels = reasonLabels;
  protected readonly search = form(signal({ text: '' }));
  readonly #found = computed(() => {
    const wanted = normaliseForSearch(this.search.text().value().trim());
    return this.people().filter(({ person }) => person.searchText.includes(wanted));
  });
  readonly #limit = linkedSignal({
    source: this.search.text().value,
    computation: () => peoplePerPage,
  });
  protected readonly isLong = computed(() => this.people().length > peoplePerPage);
  protected readonly shown = computed(() => this.#found().slice(0, this.#limit()));
  protected readonly hiddenCount = computed(() => this.#found().length - this.shown().length);

  protected showMore(): void {
    this.#limit.update((limit) => limit + peoplePerPage);
  }
}
