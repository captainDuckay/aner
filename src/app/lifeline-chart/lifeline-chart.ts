import { Component, computed, inject, signal } from '@angular/core';
import { ChartToolbar } from '../chart-toolbar/chart-toolbar';
import { describeYear } from '../dates/functions';
import { Translate } from '../language/translate';
import { LifelineRow } from '../lifeline-row/lifeline-row';
import { drawLifelines, isAliveIn } from '../lifelines/functions';
import { LineLegend } from '../line-legend/line-legend';
import { Point } from '../pan-zoom/models';
import { PersonLink } from '../person-link/person-link';
import { Phrase } from '../phrase/phrase';
import { TreeStore } from '../tree-store/tree-store';

const shortestSlidePx = 8;

@Component({
  selector: 'app-lifeline-chart',
  imports: [ChartToolbar, LifelineRow, LineLegend, PersonLink, Phrase, Translate],
  templateUrl: './lifeline-chart.html',
  styleUrl: './lifeline-chart.scss',
})
export class LifelineChart {
  protected readonly describeYear = describeYear;
  protected readonly store = inject(TreeStore);

  protected readonly chart = computed(() => {
    const [tree, centre] = [this.store.shownTree(), this.store.shownCentre()];
    return tree && centre ? drawLifelines(tree, centre) : undefined;
  });

  readonly #pointedYear = signal<number | undefined>(undefined);
  #touchStart: Point | undefined;
  protected readonly cursor = computed(() => {
    const [chart, year] = [this.chart(), this.#pointedYear()];
    if (!chart || year === undefined) return undefined;
    const left = (100 * (year - chart.firstYear)) / (chart.lastYear - chart.firstYear);
    const aliveIds = chart.groups
      .flatMap(({ lifelines }) => lifelines)
      .filter((lifeline) => isAliveIn(lifeline, year))
      .map(({ person }) => person.id);
    return { year: describeYear(year, chart.era), left, aliveIds: new Set(aliveIds) };
  });

  protected holdPointer({ pointerType, clientX, clientY }: PointerEvent): void {
    this.#touchStart = pointerType === 'touch' ? { x: clientX, y: clientY } : undefined;
  }

  protected followPointer(event: PointerEvent, plot: HTMLElement): void {
    const chart = this.chart();
    if (!chart || this.#isScrolling(event)) return;
    const { left, width } = plot.getBoundingClientRect();
    const share = (event.clientX - left) / width;
    const year = Math.round(chart.firstYear + share * (chart.lastYear - chart.firstYear));
    this.#pointedYear.set(share >= 0 && share <= 1 ? year : undefined);
  }

  protected forgetPointer(): void {
    this.#touchStart = undefined;
    this.#pointedYear.set(undefined);
  }

  #isScrolling({ clientX, clientY }: PointerEvent): boolean {
    if (!this.#touchStart || this.#pointedYear() !== undefined) return false;
    const { x, y } = this.#touchStart;
    const sideways = Math.abs(clientX - x);
    return sideways < shortestSlidePx || sideways < Math.abs(clientY - y);
  }
}
