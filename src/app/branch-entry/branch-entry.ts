import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Branch } from '../comparison/models';
import { countOf, joinInWords } from '../text/functions';
import { TreeComparison } from '../tree-comparison/tree-comparison';
import { TreeStore } from '../tree-store/tree-store';
import { mostNames, mostNamesInButton } from './constants';

@Component({
  selector: 'li[app-branch-entry]',
  imports: [RouterLink],
  templateUrl: './branch-entry.html',
  styleUrl: './branch-entry.scss',
})
export class BranchEntry {
  readonly branch = input.required<Branch>();

  readonly #comparison = inject(TreeComparison);
  readonly #store = inject(TreeStore);

  protected readonly links = computed(() =>
    this.branch()
      .links.slice(0, mostNames)
      .map(({ person, relation, relative }) => ({
        person,
        relation,
        relative,
        address: this.#store.linkTo('person', relative),
        kinship: this.#store.relationOf()(relative),
      })),
  );
  readonly #nearest = computed(() => this.branch().links.map(({ person }) => person));
  readonly #behind = computed(() => {
    const shown = new Set(this.links().map(({ person }) => person.id));
    return this.branch().people.filter(({ id }) => !shown.has(id));
  });
  protected readonly others = computed(() => {
    const people = this.#behind();
    if (people.length === 0) return '';
    const names = people.slice(0, mostNames).map(({ name }) => name);
    const rest = people.length - names.length;
    return joinInWords(rest > 0 ? [...names, countOf(rest, 'other')] : names);
  });
  protected readonly addAllLabel = computed(() => {
    const { people } = this.branch();
    return people.length === 1 ? 'Add' : `Add all ${people.length}`;
  });
  protected readonly addNearestLabel = computed(() => {
    const nearest = this.#nearest();
    if (nearest.length === this.branch().people.length) return '';
    return nearest.length <= mostNamesInButton
      ? `Only ${joinInWords(nearest.map(({ givenName }) => givenName))}`
      : `Only the closest ${nearest.length}`;
  });

  protected addAll(): void {
    this.#add(this.branch().people);
  }

  protected addNearest(): void {
    this.#add(this.#nearest());
  }

  #add(people: Branch['people']): void {
    const description =
      people.length === 1
        ? `Added ${people[0].name}`
        : `Added ${countOf(people.length, 'person', 'people')}`;
    void this.#comparison.takePeople(
      description,
      people.map(({ id }) => id),
    );
  }
}
