import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Addition } from '../additions/models';
import { translate } from '../language/functions';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'li[app-addition-entry]',
  imports: [RouterLink],
  templateUrl: './addition-entry.html',
  styleUrl: './addition-entry.scss',
})
export class AdditionEntry {
  readonly addition = input.required<Addition>();

  readonly #store = inject(TreeStore);
  protected readonly people = computed(() =>
    this.addition().people.map((person) => ({
      person,
      link: this.#store.linkTo('person', person),
    })),
  );
  protected readonly news = computed(() => {
    const { isNewPerson, added, corrected } = this.addition();
    if (isNewPerson) return [translate('additions.newInTree')];
    const told = [
      added && translate('additions.added', { what: added }),
      corrected && translate('additions.corrected', { what: corrected }),
    ].filter(Boolean);
    return told.length > 0 ? told : [translate('additions.updated')];
  });
}
