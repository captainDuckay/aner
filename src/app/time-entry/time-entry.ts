import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrOpenInNewIconComponent } from '@captains-chest/material-symbols-rounded-icons/open-in-new';
import { Translate } from '../language/translate';
import { TreeStore } from '../tree-store/tree-store';
import { TimeEntryFacts } from './models';

@Component({
  selector: 'li[app-time-entry]',
  imports: [MsrOpenInNewIconComponent, RouterLink, Translate],
  templateUrl: './time-entry.html',
  styleUrl: './time-entry.scss',
  host: { '[attr.data-kind]': 'entry().kind' },
})
export class TimeEntry {
  readonly entry = input.required<TimeEntryFacts>();
  readonly name = input.required<string>();

  readonly #store = inject(TreeStore);

  protected readonly link = computed(() => this.#store.linkTo('person', this.entry().person));
}
