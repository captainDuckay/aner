import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrChevronRightIconComponent } from '@captains-chest/material-symbols-rounded-icons/chevron-right';
import { Person } from '../family-tree/models';
import {
  createRelationFinder,
  findRelationPath,
  findSharedDescendant,
  tellStepsNotByBirth,
  tellUncertainSteps,
} from '../kinship/functions';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { RelativePicker } from '../relative-picker/relative-picker';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-relation-path',
  imports: [MsrChevronRightIconComponent, RelativePicker, RouterLink, Translate],
  templateUrl: './relation-path.html',
  styleUrl: './relation-path.scss',
})
export class RelationPath {
  readonly person = input.required<Person>();

  protected readonly store = inject(TreeStore);
  readonly #personId = computed(() => this.person().id);
  protected readonly isChoosing = linkedSignal({
    source: this.#personId,
    computation: () => false,
  });
  protected readonly chosen = linkedSignal<string, Person | undefined>({
    source: this.#personId,
    computation: () => undefined,
  });
  protected readonly origin = computed(() => this.chosen() ?? this.store.startPerson());
  protected readonly others = computed(() =>
    [...(this.store.tree()?.people.values() ?? [])].filter(
      ({ id }) => id !== this.person().id && id !== this.origin()?.id,
    ),
  );
  readonly #relationOf = computed(() => {
    const [tree, chosen] = [this.store.tree(), this.chosen()];
    return tree && chosen ? createRelationFinder(tree, chosen) : this.store.relationOf();
  });
  protected readonly path = computed(() => {
    const [tree, origin] = [this.store.tree(), this.origin()];
    return tree && origin ? findRelationPath(tree, origin, this.person()) : undefined;
  });
  protected readonly uncertain = computed(() => {
    const path = this.path();
    return path ? tellUncertainSteps(path).join(' ') : '';
  });
  protected readonly notByBirth = computed(() => {
    const [tree, path] = [this.store.tree(), this.path()];
    return tree && path ? tellStepsNotByBirth(tree, path).join(' ') : '';
  });
  protected readonly relation = computed(() => {
    const [tree, path] = [this.store.tree(), this.path()];
    const relation = this.#relationOf()(this.person());
    const partner = path?.startPartner && (path.toStart.at(-1) ?? path.shared[0]);
    if (relation || !tree || !partner) return relation;
    return translate('relationPath.throughPartner', {
      relation: createRelationFinder(tree, partner)(this.person()),
      partner: partner.name,
    });
  });
  protected readonly sharedDescendant = computed(() => {
    const [tree, origin] = [this.store.tree(), this.origin()];
    return tree && origin && findSharedDescendant(tree, origin, this.person());
  });

  protected readonly partner = computed(() => this.#describeIfAny(this.path()?.partner));
  protected readonly startPartner = computed(() => this.#describeIfAny(this.path()?.startPartner));
  // Someone's own ancestor or descendant is at the end of a single line.
  protected readonly line = computed(() => {
    const { shared = [], toStart = [], toPerson = [] } = this.path() ?? {};
    if (toStart.length > 0 && toPerson.length > 0) return [];
    return [...[...toStart].reverse(), ...shared, ...toPerson].map(this.#describe);
  });
  protected readonly shared = computed(() => (this.path()?.shared ?? []).map(this.#describe));
  protected readonly branches = computed(() => {
    const { toStart = [], toPerson = [] } = this.path() ?? {};
    return [
      { key: 'start', steps: toStart.map(this.#describe), partner: this.startPartner() },
      { key: 'person', steps: toPerson.map(this.#describe), partner: this.partner() },
    ];
  });

  protected choose(person: Person | undefined): void {
    this.chosen.set(person);
    this.isChoosing.set(false);
  }

  readonly #describe = (person: Person) => ({
    person,
    link: this.store.linkTo('person', person),
    relation: person.id === this.chosen()?.id ? '' : this.#relationOf()(person),
  });

  #describeIfAny(person: Person | undefined) {
    return person && this.#describe(person);
  }
}
