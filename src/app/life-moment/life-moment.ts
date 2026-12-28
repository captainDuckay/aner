import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LifeMoment as LifeMomentModel } from '../life-story/models';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'li[app-life-moment]',
  imports: [RouterLink],
  templateUrl: './life-moment.html',
  styleUrl: './life-moment.scss',
})
export class LifeMoment {
  readonly moment = input.required<LifeMomentModel>();

  readonly #store = inject(TreeStore);

  protected readonly link = computed(() => this.#store.linkTo('person', this.moment().relative));
}
