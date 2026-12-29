import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { describeYear } from '../dates/functions';
import { Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { StartChoice } from '../start-choice/start-choice';
import { findSeparateFamilies } from '../start-person/functions';
import { FamilyChoice, StartSuggestion } from '../start-person/models';
import { normaliseForSearch } from '../text/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { readStartPersonId, setStartPerson } from '../tree-editing/functions';
import { defaultView, startPersonAlias } from '../tree-route/constants';
import { TreeRoute } from '../tree-route/tree-route';
import { TreeStore } from '../tree-store/tree-store';

const mostResults = 8;

interface Choice {
  readonly person: Person;
  readonly remark: string;
}

interface ChoiceGroup {
  readonly key: string;
  readonly title: string;
  readonly size: string;
  readonly choices: readonly Choice[];
}

const describeReach = (ancestorCount: number, generationCount: number): string => {
  if (ancestorCount === 0) return translate('welcome.noAncestorsInFile');
  const ancestors = translate('counts.ancestors', { count: ancestorCount });
  const generations = translate('counts.generations', { count: generationCount });
  return translate('welcome.reach', { ancestors, generations });
};

const toChoice = ({ person, ancestorCount, generations }: StartSuggestion): Choice => ({
  person,
  remark: describeReach(ancestorCount, generations - 1),
});

const describeTies = ({ ancestorCount, generations, descendantCount }: FamilyChoice): string =>
  [
    ancestorCount > 0 && describeReach(ancestorCount, generations - 1),
    descendantCount > 0 && translate('counts.descendants', { count: descendantCount }),
  ]
    .filter(Boolean)
    .join(', ');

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
      .flatMap(({ birth }) =>
        birth?.date?.year === undefined ? [] : { year: birth.date.year, era: birth.date.era },
      )
      .sort((a, b) => a.year - b.year);
    const [first, last] = [years.at(0), years.at(-1)].map(
      (born) => born && describeYear(born.year, born.era),
    );
    const span = first && last ? translate('welcome.bornBetween', { first, last }) : '';
    const people = translate('counts.people', { count: tree.people.size });
    const families = translate('counts.families', { count: tree.families.size });
    return translate('welcome.in', { people, families, bornBetween: span });
  });
  protected readonly currentId = computed(() => readStartPersonId(this.#document.records()));
  protected readonly choices = computed(() => {
    const words = normaliseForSearch(this.search.query().value()).split(/\s+/).filter(Boolean);
    if (words.length === 0) return this.#store.startSuggestions().map(toChoice);
    return [...(this.#document.tree()?.people.values() ?? [])]
      .filter(({ searchText }) => words.every((word) => searchText.includes(word)))
      .slice(0, mostResults)
      .map((person) => ({ person, remark: '' }));
  });

  protected readonly families = computed<readonly ChoiceGroup[]>(() => {
    const tree = this.#document.tree();
    if (!tree) return [];
    const { families, alone } = findSeparateFamilies(tree, this.currentId());
    if (families.length < 2) return [];
    const groups = families.map(({ key, name, peopleCount, choices }) => ({
      key,
      title: name,
      size: translate('counts.people', { count: peopleCount }),
      choices: choices.map((choice) => ({ person: choice.person, remark: describeTies(choice) })),
    }));
    const others = { key: 'alone', title: translate('welcome.alone'), size: '' };
    return alone.length > 0
      ? [...groups, { ...others, choices: alone.map((person) => ({ person, remark: '' })) }]
      : groups;
  });
  protected readonly groups = computed<readonly ChoiceGroup[]>(() =>
    this.search.query().value().trim() || this.families().length === 0
      ? [{ key: 'all', title: '', size: '', choices: this.choices() }]
      : this.families(),
  );

  protected choose(person: Person): void {
    this.#document.prefer(
      translate('welcome.treeNowStartsFrom', { person: person.name }),
      (records) => setStartPerson(records, person.id),
    );
    void this.#router.navigate([
      '/tree',
      this.#route.treeId() ?? '',
      defaultView,
      startPersonAlias,
    ]);
  }
}
