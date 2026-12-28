import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { BranchEntry } from '../branch-entry/branch-entry';
import { CompareChoices } from '../compare-choices/compare-choices';
import { Difference, PersonDifferences as PersonDifferencesModel } from '../comparison/models';
import { PersonDifferences } from '../person-differences/person-differences';
import { PersonLink } from '../person-link/person-link';
import { countOf } from '../text/functions';
import { TreeComparison } from '../tree-comparison/tree-comparison';
import {
  comparePartExplanations,
  comparePartLabels,
  compareParts,
  entriesPerPage,
} from './constants';
import { ComparePart } from './types';

const keepOnly = (
  details: readonly PersonDifferencesModel[],
  isWanted: (difference: Difference) => boolean,
): readonly PersonDifferencesModel[] =>
  details.flatMap(({ person, differences }) => {
    const wanted = differences.filter(isWanted);
    return wanted.length > 0 ? [{ person, differences: wanted }] : [];
  });

@Component({
  selector: 'app-compare-page',
  imports: [BranchEntry, CompareChoices, PersonDifferences, PersonLink],
  templateUrl: './compare-page.html',
  styleUrl: './compare-page.scss',
})
export class ComparePage {
  protected readonly service = inject(TreeComparison);
  protected readonly comparison = this.service.comparison;

  protected readonly summary = computed(() => {
    const matched = this.comparison()?.pairs.people.size ?? 0;
    const unconnected = this.comparison()?.unconnected.length ?? 0;
    if (matched === 0) {
      return 'Nobody in this file looks like anyone in your tree, so there is nothing to compare.';
    }
    const shared = `${countOf(matched, 'person is', 'people are')} in both.`;
    return unconnected > 0
      ? `${shared} ${countOf(unconnected, 'person in the file is', 'people in the file are')} not related to any of them, and left out here.`
      : shared;
  });

  readonly #newDetails = computed(() =>
    keepOnly(this.service.details(), ({ kind }) => kind !== 'disagrees'),
  );
  readonly #disagreements = computed(() =>
    keepOnly(this.service.details(), ({ kind }) => kind === 'disagrees'),
  );
  readonly #entries = computed(() => ({
    people: this.comparison()?.branches ?? [],
    details: this.#newDetails(),
    disagreements: this.#disagreements(),
    onlyHere: this.comparison()?.onlyHere ?? [],
  }));
  protected readonly parts = computed(() => {
    const { people, details, disagreements, onlyHere } = this.#entries();
    const countDifferences = (list: readonly PersonDifferencesModel[]) =>
      list.reduce((sum, { differences }) => sum + differences.length, 0);
    const counts: Readonly<Record<ComparePart, number>> = {
      people: people.reduce((sum, branch) => sum + branch.people.length, 0),
      details: countDifferences(details),
      disagreements: countDifferences(disagreements),
      onlyHere: onlyHere.length,
    };
    return compareParts
      .map((part) => ({ part, label: comparePartLabels[part], count: counts[part] }))
      .filter(({ count }) => count > 0);
  });

  readonly #wantedPart = signal<ComparePart | undefined>(undefined);
  protected readonly part = computed(() => {
    const parts = this.parts().map(({ part }) => part);
    const wanted = this.#wantedPart();
    return wanted && parts.includes(wanted) ? wanted : parts[0];
  });
  protected readonly explanation = computed(() => {
    const part = this.part();
    return part ? comparePartExplanations[part] : '';
  });

  protected readonly limit = linkedSignal({
    source: this.part,
    computation: () => entriesPerPage,
  });
  protected readonly branches = computed(() => this.#entries().people.slice(0, this.limit()));
  protected readonly details = computed(() => this.#entries().details.slice(0, this.limit()));
  protected readonly disagreements = computed(() =>
    this.#entries().disagreements.slice(0, this.limit()),
  );
  protected readonly onlyHere = computed(() => this.#entries().onlyHere.slice(0, this.limit()));
  protected readonly hiddenCount = computed(() => {
    const part = this.part();
    return part ? Math.max(0, this.#entries()[part].length - this.limit()) : 0;
  });

  protected readonly addAllLabel = computed(() => {
    const part = this.part();
    const count = this.parts().find((option) => option.part === part)?.count ?? 0;
    if (count < 2) return '';
    if (part === 'people') return `Add all ${countOf(count, 'person', 'people')}`;
    return part === 'details' ? `Add all ${countOf(count, 'detail')}` : '';
  });

  protected show(part: ComparePart): void {
    this.#wantedPart.set(part);
  }

  protected showMore(): void {
    this.limit.update((limit) => limit + entriesPerPage);
  }

  protected addAll(): void {
    const { people, details } = this.#entries();
    if (this.part() === 'people') {
      const ids = people.flatMap((branch) => branch.people.map(({ id }) => id));
      void this.service.takePeople(`Added ${countOf(ids.length, 'person', 'people')}`, ids);
    } else {
      const differences = details.flatMap((entry) => entry.differences);
      void this.service.take(`Added ${countOf(differences.length, 'detail')}`, differences);
    }
  }
}
