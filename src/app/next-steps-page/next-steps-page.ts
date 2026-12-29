import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { findAnniversaries } from '../anniversaries/functions';
import { AnniversaryList } from '../anniversary-list/anniversary-list';
import { ArchiveLinks } from '../archive-links/archive-links';
import { mostCommonCountry } from '../archives/functions';
import { BarRow } from '../bar-row/bar-row';
import { calendarType } from '../family-calendar/constants';
import { findYearlyDays, writeCalendar } from '../family-calendar/functions';
import { offerDownload } from '../file-access/functions';
import { ancestorsOf } from '../kinship/functions';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { findLivingIds } from '../living/functions';
import { stepKindExplanations, stepKindLabels, stepKinds } from '../next-steps/constants';
import { findNextSteps, measureProgress, readDismissedSteps } from '../next-steps/functions';
import { StepKind } from '../next-steps/types';
import { SearchEntry } from '../search-entry/search-entry';
import { latestSearchesShown } from '../searches/constants';
import { findLatestSearches } from '../searches/functions';
import { StepEntry } from '../step-entry/step-entry';
import { TreeDocument } from '../tree-document/tree-document';
import { restoreSteps } from '../tree-editing/functions';
import { TreeStore } from '../tree-store/tree-store';

const stepsPerPage = 12;

@Component({
  selector: 'app-next-steps',
  imports: [ArchiveLinks, BarRow, AnniversaryList, RouterLink, SearchEntry, StepEntry, Translate],
  templateUrl: './next-steps-page.html',
  styleUrl: './next-steps-page.scss',
})
export class NextSteps {
  protected readonly store = inject(TreeStore);
  readonly #document = inject(TreeDocument);
  readonly #now = new Date();

  readonly #ancestors = computed(() => {
    const [tree, start] = [this.store.tree(), this.store.startPerson()];
    return tree && start ? ancestorsOf(tree, start) : [];
  });
  protected readonly progress = computed(() => {
    const [tree, start] = [this.store.tree(), this.store.startPerson()];
    if (!tree || !start) return [];
    return measureProgress(tree, start).map(({ generation, label, known, people, possible }) => ({
      generation,
      label,
      share: (known / possible) * 100,
      isShared: people < known,
      value:
        people < known
          ? translate('nextStepsPage.knownOfShared', {
              known,
              possible,
              people: translate('counts.people', { count: people }),
            })
          : translate('nextStepsPage.knownOf', { known, possible }),
    }));
  });
  protected readonly hasSharedPlaces = computed(() =>
    this.progress().some(({ isShared }) => isShared),
  );
  protected readonly isStory = computed(
    () => this.store.startPerson()?.birth?.date?.era === 'galactic',
  );
  protected readonly reach = computed(() => {
    const known = this.#ancestors().slice(1);
    const oldest = known
      .filter(({ person }) => person.birth?.date?.year !== undefined)
      .sort((a, b) => (a.person.birth?.date?.year ?? 0) - (b.person.birth?.date?.year ?? 0))[0];
    const ancestors = translate('counts.ancestors', { count: known.length });
    const count = translate('nextStepsPage.youKnow', { ancestors });
    return oldest
      ? translate('nextStepsPage.earliestIsBorn', {
          count,
          person: oldest.person.name,
          birth: oldest.person.birth?.date?.text,
        })
      : `${count}.`;
  });

  readonly #living = computed(() => {
    const tree = this.store.tree();
    return tree ? findLivingIds(tree, this.#now.getFullYear()) : new Set<string>();
  });
  readonly #dismissed = computed(() => readDismissedSteps(this.#document.records()));
  protected readonly dismissedCount = computed(() => this.#dismissed().size);
  readonly #steps = computed(() => {
    const [tree, start] = [this.store.tree(), this.store.startPerson()];
    return tree && start ? findNextSteps(tree, start, this.#dismissed(), this.#living()) : [];
  });
  protected readonly kinds = computed(() =>
    stepKinds
      .map((kind) => ({
        kind,
        label: stepKindLabels[kind],
        count: this.#steps().filter((step) => step.kind === kind).length,
      }))
      .filter(({ count }) => count > 0),
  );

  readonly #wantedKind = signal<StepKind | undefined>(undefined);
  protected readonly kind = computed(() => {
    const kinds = this.kinds().map(({ kind }) => kind);
    const wanted = this.#wantedKind();
    if (wanted && kinds.includes(wanted)) return wanted;
    return kinds.includes('parents') ? 'parents' : kinds[0];
  });
  protected readonly explanation = computed(() => {
    const kind = this.kind();
    return kind ? translate(stepKindExplanations[kind]) : '';
  });

  protected readonly limit = linkedSignal({
    source: this.kind,
    computation: () => stepsPerPage,
  });
  readonly #stepsOfKind = computed(() => this.#steps().filter(({ kind }) => kind === this.kind()));
  protected readonly steps = computed(() => this.#stepsOfKind().slice(0, this.limit()));
  protected readonly hiddenCount = computed(() => this.#stepsOfKind().length - this.steps().length);

  protected readonly country = computed(() => {
    const tree = this.store.tree();
    return tree && mostCommonCountry(tree);
  });

  protected readonly anniversaries = computed(() => {
    const tree = this.store.tree();
    const ancestorIds = new Set(this.#ancestors().map(({ person }) => person.id));
    return tree ? findAnniversaries(tree, ancestorIds, this.#living(), this.#now) : [];
  });
  protected readonly yearlyDays = computed(() => {
    const tree = this.store.tree();
    return tree ? findYearlyDays(tree, this.#living()) : [];
  });
  protected readonly latestSearches = computed(() => {
    const tree = this.store.tree();
    return tree ? findLatestSearches(tree, latestSearchesShown) : [];
  });

  protected show(kind: StepKind): void {
    this.#wantedKind.set(kind);
  }

  protected showMore(): void {
    this.limit.update((limit) => limit + stepsPerPage);
  }

  protected saveCalendar(): void {
    const content = new Blob([writeCalendar(this.yearlyDays(), this.#now)], {
      type: calendarType,
    });
    offerDownload(`${translate('familyCalendar.fileName')}.ics`, content);
  }

  protected restore(): void {
    this.#document.edit(translate('nextStepsPage.allHiddenStepsAreBack'), restoreSteps);
  }
}
