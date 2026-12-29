import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Anniversary } from '../anniversaries/models';
import { currentLocale } from '../language/functions';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'ul[app-anniversary-list]',
  imports: [RouterLink],
  templateUrl: './anniversary-list.html',
  styleUrl: './anniversary-list.scss',
})
export class AnniversaryList {
  readonly anniversaries = input.required<readonly Anniversary[]>();

  readonly #store = inject(TreeStore);
  protected readonly entries = computed(() => {
    const calendar = new Intl.DateTimeFormat(currentLocale(), { day: 'numeric', month: 'long' });
    return this.anniversaries().map(({ key, person, text, date }) => ({
      key,
      day: calendar.format(date),
      name: person.name,
      link: this.#store.linkTo('person', person),
      text,
    }));
  });
}
