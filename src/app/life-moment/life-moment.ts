import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventMarker } from '../event-marker/event-marker';
import { Person } from '../family-tree/models';
import { Translate } from '../language/translate';
import { LifeMoment as LifeMomentModel } from '../life-story/models';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'li[app-life-moment]',
  imports: [EventMarker, RouterLink, Translate],
  templateUrl: './life-moment.html',
  styleUrl: './life-moment.scss',
})
export class LifeMoment {
  readonly moment = input.required<LifeMomentModel>();
  readonly person = input.required<Person>();

  readonly #store = inject(TreeStore);

  protected readonly link = computed(() => this.#store.linkTo('person', this.moment().relative));
}
