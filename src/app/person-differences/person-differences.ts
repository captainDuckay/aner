import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Difference, PersonDifferences as PersonDifferencesModel } from '../comparison/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { TreeComparison } from '../tree-comparison/tree-comparison';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'li[app-person-differences]',
  imports: [RouterLink, Translate],
  templateUrl: './person-differences.html',
  styleUrl: './person-differences.scss',
})
export class PersonDifferences {
  readonly details = input.required<PersonDifferencesModel>();

  readonly #comparison = inject(TreeComparison);
  readonly #store = inject(TreeStore);

  protected readonly profileLink = computed(() =>
    this.#store.linkTo('person', this.details().person),
  );
  protected readonly relation = computed(() => this.#store.relationOf()(this.details().person));
  protected readonly canAddAll = computed(() => {
    const { differences } = this.details();
    return differences.length > 1 && differences.every(({ kind }) => kind !== 'disagrees');
  });

  protected take(...differences: readonly Difference[]): void {
    const { name } = this.details().person;
    void this.#comparison.take(translate('personDifferences.changed', { name }), differences);
  }

  protected keepMine(difference: Difference): void {
    this.#comparison.settle(difference);
  }
}
