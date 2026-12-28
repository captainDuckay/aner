import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { FormField, form } from '@angular/forms/signals';
import { signal } from '@angular/core';
import { Person } from '../family-tree/models';
import { suggestStartPeople } from '../start-person/functions';
import { countOf, normaliseForSearch } from '../text/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { readStartPersonId, setStartPerson } from '../tree-editing/functions';
import { StartChoice } from '../start-choice/start-choice';
import { TreeRoute } from '../tree-route/tree-route';

const mostResults = 8;

@Component({
  selector: 'app-welcome',
  imports: [FormField, StartChoice],
  templateUrl: './welcome.html',
  styleUrl: './welcome.scss',
})
export class Welcome {
  readonly #document = inject(TreeDocument);
  readonly #route = inject(TreeRoute);
  readonly #router = inject(Router);

  protected readonly search = form(signal({ query: '' }));

  protected readonly summary = computed(() => {
    const tree = this.#document.tree();
    if (!tree) return '';
    const years = [...tree.people.values()]
      .flatMap(({ birth }) => birth?.date?.year ?? [])
      .sort((a, b) => a - b);
    const span = years.length > 0 ? `, born from ${years[0]} to ${years.at(-1)}` : '';
    return `${countOf(tree.people.size, 'person', 'people')} in ${countOf(tree.families.size, 'family', 'families')}${span}.`;
  });
  protected readonly currentId = computed(() => readStartPersonId(this.#document.records()));
  readonly #suggestions = computed(() => {
    const tree = this.#document.tree();
    return tree ? suggestStartPeople(tree) : [];
  });
  protected readonly choices = computed(() => {
    const words = normaliseForSearch(this.search.query().value()).split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      return this.#suggestions().map(({ person, ancestorCount, generations }) => ({
        person,
        remark:
          ancestorCount > 0
            ? `${countOf(ancestorCount, 'ancestor')} in ${countOf(generations - 1, 'generation')}`
            : 'No ancestors in the file',
      }));
    }
    return [...(this.#document.tree()?.people.values() ?? [])]
      .filter(({ searchText }) => words.every((word) => searchText.includes(word)))
      .slice(0, mostResults)
      .map((person) => ({ person, remark: '' }));
  });

  protected choose(person: Person): void {
    this.#document.prefer(`The tree now starts from ${person.name}`, (records) =>
      setStartPerson(records, person.id),
    );
    void this.#router.navigate(['/tree', this.#route.treeId() ?? '', 'ancestors', 'start']);
  }
}
