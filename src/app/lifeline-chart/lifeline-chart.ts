import { Component, computed, inject, signal } from '@angular/core';
import { ChartToolbar } from '../chart-toolbar/chart-toolbar';
import { LifelineRow } from '../lifeline-row/lifeline-row';
import { drawLifelines, isAliveIn } from '../lifelines/functions';
import { LineLegend } from '../line-legend/line-legend';
import { PersonLink } from '../person-link/person-link';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-lifeline-chart',
  imports: [ChartToolbar, LifelineRow, LineLegend, PersonLink],
  templateUrl: './lifeline-chart.html',
  styleUrl: './lifeline-chart.scss',
})
export class LifelineChart {
  protected readonly store = inject(TreeStore);

  protected readonly chart = computed(() => {
    const [tree, focus] = [this.store.tree(), this.store.focus()];
    return tree && focus ? drawLifelines(tree, focus) : undefined;
  });

  readonly #pointedYear = signal<number | undefined>(undefined);
  protected readonly cursor = computed(() => {
    const [chart, year] = [this.chart(), this.#pointedYear()];
    if (!chart || year === undefined) return undefined;
    const left = (100 * (year - chart.firstYear)) / (chart.lastYear - chart.firstYear);
    const aliveIds = chart.groups
      .flatMap(({ lifelines }) => lifelines)
      .filter((lifeline) => isAliveIn(lifeline, year))
      .map(({ person }) => person.id);
    return { year, left, aliveIds: new Set(aliveIds) };
  });

  protected followPointer(event: PointerEvent, plot: HTMLElement): void {
    const chart = this.chart();
    if (!chart) return;
    const { left, width } = plot.getBoundingClientRect();
    const share = (event.clientX - left) / width;
    const year = Math.round(chart.firstYear + share * (chart.lastYear - chart.firstYear));
    this.#pointedYear.set(share >= 0 && share <= 1 ? year : undefined);
  }

  protected forgetPointer(): void {
    this.#pointedYear.set(undefined);
  }
}
