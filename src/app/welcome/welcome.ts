import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { StartChoice } from '../start-choice/start-choice';
import { normaliseForSearch } from '../text/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { readStartPersonId, setStartPerson } from '../tree-editing/functions';
import { TreeRoute } from '../tree-route/tree-route';
import { TreeStore } from '../tree-store/tree-store';

const mostResults = 8;

const describeReach = (ancestorCount: number, generationCount: number): string => {
  if (ancestorCount === 0) return translate('welcome.noAncestorsInFile');
  const ancestors = translate('counts.ancestors', { count: ancestorCount });
  const generations = translate('counts.generations', { count: generationCount });
  return translate('welcome.reach', { ancestors, generations });
};

@Component({
  selector: 'app-welcome',
  imports: [FormField, StartChoice, Translate],
  templateUrl: './welcome.html',
  styleUrl: './welcome.scss',
})
export class Welcome {
  readonly #document = inject(TreeDocument);
  readonly #route = inject(TreeRoute);
  readonly #router = inject(Router);
  readonly #store = inject(TreeStore);

  protected readonly search = form(signal({ query: '' }));

  protected readonly summary = computed(() => {
    const tree = this.#document.tree();
    if (!tree) return '';
    const years = [...tree.people.values()]
      .flatMap(({ birth }) => birth?.date?.year ?? [])
      .sort((a, b) => a - b);
    const span =
      years.length > 0
        ? translate('welcome.bornBetween', { first: years[0], last: years.at(-1) })
        : '';
    const people = translate('counts.people', { count: tree.people.size });
    const families = translate('counts.families', { count: tree.families.size });
    return translate('welcome.in', { people, families, bornBetween: span });
  });
  protected readonly currentId = computed(() => readStartPersonId(this.#document.records()));
  protected readonly choices = computed(() => {
    const words = normaliseForSearch(this.search.query().value()).split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      return this.#store.startSuggestions().map(({ person, ancestorCount, generations }) => ({
        person,
        remark: describeReach(ancestorCount, generations - 1),
      }));
    }
    return [...(this.#document.tree()?.people.values() ?? [])]
      .filter(({ searchText }) => words.every((word) => searchText.includes(word)))
      .slice(0, mostResults)
      .map((person) => ({ person, remark: '' }));
  });

  protected choose(person: Person): void {
    this.#document.prefer(
      translate('welcome.treeNowStartsFrom', { person: person.name }),
      (records) => setStartPerson(records, person.id),
    );
    void this.#router.navigate(['/tree', this.#route.treeId() ?? '', 'ancestors', 'start']);
  }
}
