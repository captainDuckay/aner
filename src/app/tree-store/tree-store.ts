import { Injectable, computed, inject, linkedSignal } from '@angular/core';
import { Router } from '@angular/router';
import { withChosenParents } from '../family-tree/functions';
import { Person } from '../family-tree/models';
import { createRelationFinder } from '../kinship/functions';
import { suggestStartPeople } from '../start-person/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { readStartPersonId } from '../tree-editing/functions';
import { startPersonAlias, viewsWithCentre } from '../tree-route/constants';
import { TreeRoute } from '../tree-route/tree-route';

@Injectable({ providedIn: 'root' })
export class TreeStore {
  readonly #document = inject(TreeDocument);
  readonly #route = inject(TreeRoute);
  readonly #router = inject(Router);

  readonly tree = this.#document.tree;
  readonly hasFailed = this.#document.isMissing;
  readonly chartView = this.#route.lastChartView;

  readonly startSuggestions = computed(() => {
    const tree = this.tree();
    return tree ? suggestStartPeople(tree) : [];
  });
  readonly startPerson = computed<Person | undefined>(() => {
    const tree = this.tree();
    if (!tree) return undefined;
    const chosen = readStartPersonId(this.#document.records());
    return tree.people.get(chosen ?? '') ?? this.startSuggestions()[0]?.person;
  });
  readonly centre = computed<Person | undefined>(() => {
    const id = this.#route.personId() ?? startPersonAlias;
    return id === startPersonAlias ? this.startPerson() : this.tree()?.people.get(id);
  });
  readonly #chosenParents = linkedSignal<string | undefined, ReadonlyMap<string, string>>({
    source: this.#route.treeId,
    computation: () => new Map(),
  });
  // The tree as it is looked at. What is recorded stays in `tree`.
  readonly shownTree = computed(() => {
    const tree = this.tree();
    return tree && withChosenParents(tree, this.#chosenParents());
  });
  readonly shownCentre = computed(() => this.shownTree()?.people.get(this.centre()?.id ?? ''));
  readonly selected = computed<Person | undefined>(() =>
    this.tree()?.people.get(this.#route.selectedId() ?? ''),
  );
  readonly relationOf = computed(() => {
    const [tree, start] = [this.tree(), this.startPerson()];
    return tree && start ? createRelationFinder(tree, start) : () => '';
  });

  select(person: Person | undefined): void {
    if (this.#route.view() === 'person') {
      if (person) void this.#router.navigate([...this.linkTo('person', person)]);
      return;
    }
    this.#selectById(person?.id);
  }

  chooseParents(personId: string, familyId: string): void {
    this.#chosenParents.update((chosen) => new Map(chosen).set(personId, familyId));
  }

  hasChosenParents(personId: string): boolean {
    return this.#chosenParents().has(personId);
  }

  show(id: string): void {
    if (viewsWithCentre.includes(this.#route.view())) this.#selectById(id);
  }

  leave(id: string): void {
    if (this.#route.personId() === id) {
      void this.#router.navigate([...this.linkTo(this.chartView())]);
    } else if (this.#route.selectedId() === id) {
      this.#selectById(undefined);
    }
  }

  linkTo(view: string, person?: Person): readonly string[] {
    const id = !person || person.id === this.startPerson()?.id ? startPersonAlias : person.id;
    return ['/tree', this.#route.treeId() ?? '', view, id];
  }

  #selectById(id: string | undefined): void {
    void this.#router.navigate([], {
      queryParams: { person: id ?? null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
