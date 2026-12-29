import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrChevronRightIconComponent } from '@captains-chest/material-symbols-rounded-icons/chevron-right';
import { Person } from '../family-tree/models';
import { RelationPath as Path } from '../kinship/models';
import { Translate } from '../language/translate';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-relation-path',
  imports: [MsrChevronRightIconComponent, RouterLink, Translate],
  templateUrl: './relation-path.html',
  styleUrl: './relation-path.scss',
})
export class RelationPath {
  readonly path = input.required<Path>();

  readonly #store = inject(TreeStore);

  protected readonly partner = computed(() => {
    const { partner } = this.path();
    return partner && this.#describe(partner);
  });
  // Someone's own ancestor or descendant is at the end of a single line.
  protected readonly line = computed(() => {
    const { shared, toStart, toPerson } = this.path();
    if (toStart.length > 0 && toPerson.length > 0) return [];
    return [...[...toStart].reverse(), ...shared, ...toPerson].map(this.#describe);
  });
  protected readonly shared = computed(() => this.path().shared.map(this.#describe));
  protected readonly branches = computed(() => {
    const { toStart, toPerson } = this.path();
    return [
      { key: 'start', steps: toStart.map(this.#describe), partner: undefined },
      { key: 'person', steps: toPerson.map(this.#describe), partner: this.partner() },
    ];
  });

  readonly #describe = (person: Person) => ({
    person,
    link: this.#store.linkTo('person', person),
    relation: this.#store.relationOf()(person),
  });
}
