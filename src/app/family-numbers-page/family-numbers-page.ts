import { Component, computed, inject } from '@angular/core';
import { describeYear } from '../dates/functions';
import { BarRow } from '../bar-row/bar-row';
import { yearsPerPeriod } from '../family-numbers/constants';
import {
  countGivenNames,
  countSurnames,
  findFamilyRecords,
  measureLifespans,
} from '../family-numbers/functions';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { PersonLink } from '../person-link/person-link';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-family-numbers-page',
  imports: [BarRow, PersonLink, Translate],
  templateUrl: './family-numbers-page.html',
  styleUrl: './family-numbers-page.scss',
})
export class FamilyNumbersPage {
  readonly #tree = inject(TreeStore).tree;
  readonly #now = new Date();

  protected readonly extent = computed(() => {
    const tree = this.#tree();
    return translate('familyNumbers.extent', {
      people: translate('counts.people', { count: tree?.people.size ?? 0 }),
      families: translate('counts.families', { count: tree?.families.size ?? 0 }),
    });
  });

  readonly #lifespans = computed(() => {
    const tree = this.#tree();
    return tree && measureLifespans(tree, this.#now);
  });
  protected readonly periods = computed(() =>
    (this.#lifespans()?.periods ?? []).map(({ start, era, average, count }) => ({
      start,
      label: `${describeYear(start, era)}–${describeYear(start + yearsPerPeriod - 1, era)}`,
      share: average,
      value: translate('familyNumbers.averageOf', {
        years: translate('counts.years', { count: average }),
        people: translate('counts.people', { count }),
      }),
    })),
  );
  protected readonly diedYoung = computed(() => {
    const count = this.#lifespans()?.diedYoung ?? 0;
    return count > 0 ? translate('counts.diedYoung', { count }) : '';
  });

  protected readonly names = computed(() => {
    const tree = this.#tree();
    if (!tree) return [];
    return [
      { title: translate('familyNumbers.women'), names: countGivenNames(tree, 'female') },
      { title: translate('familyNumbers.men'), names: countGivenNames(tree, 'male') },
      { title: translate('familyNumbers.surnames'), names: countSurnames(tree) },
    ].filter(({ names }) => names.length > 0);
  });

  protected readonly records = computed(() => {
    const tree = this.#tree();
    return tree ? findFamilyRecords(tree, this.#now) : [];
  });
}
