import { Component, computed, inject, input, linkedSignal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { MsrSwapHorizIconComponent } from '@captains-chest/material-symbols-rounded-icons/swap-horiz';
import { MsrSwapVertIconComponent } from '@captains-chest/material-symbols-rounded-icons/swap-vert';
import { ChartCard } from '../chart-card/chart-card';
import { ChartSettings } from '../chart-settings/chart-settings';
import { ChartToolbar } from '../chart-toolbar/chart-toolbar';
import { Editor } from '../editor/editor';
import { parentsOf } from '../family-tree/functions';
import { Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { LineLegend } from '../line-legend/line-legend';
import { NumberStepper } from '../number-stepper/number-stepper';
import { Point } from '../pan-zoom/models';
import { PanZoom } from '../pan-zoom/pan-zoom';
import { cardSizes } from '../tree-layout/constants';
import { drawChart, generationsThatFit, revealAncestor } from '../tree-layout/functions';
import { MissingParent, OtherParents } from '../tree-layout/models';
import { ChartKind } from '../tree-layout/types';
import { TreeStore } from '../tree-store/tree-store';
import { chartAnchors, maxGenerations } from './constants';

const noKeys: ReadonlySet<string> = new Set();

@Component({
  selector: 'app-tree-chart',
  imports: [
    ChartCard,
    ChartToolbar,
    LineLegend,
    MsrSwapHorizIconComponent,
    MsrSwapVertIconComponent,
    NumberStepper,
    PanZoom,
    Translate,
  ],
  templateUrl: './tree-chart.html',
  styleUrl: './tree-chart.scss',
})
export class TreeChart {
  readonly kind = input.required<ChartKind>();

  protected readonly store = inject(TreeStore);
  protected readonly settings = inject(ChartSettings);
  protected readonly editor = inject(Editor);

  protected readonly mostGenerations = computed(() => {
    const [tree, centre] = [this.store.shownTree(), this.store.shownCentre()];
    return tree && centre
      ? generationsThatFit(this.kind(), tree, centre, maxGenerations)
      : maxGenerations;
  });
  protected readonly generations = computed(() =>
    Math.min(this.settings.generations()[this.kind()], this.mostGenerations()),
  );
  protected readonly orientation = computed(() => this.settings.orientations()[this.kind()]);
  protected readonly turnLabel = computed(() =>
    this.orientation() === 'horizontal'
      ? translate('treeChart.turnUpright')
      : translate('treeChart.turnSideways'),
  );
  protected readonly cardSize = computed(() => cardSizes[this.orientation()]);
  protected readonly anchor = computed(() => chartAnchors[this.kind()][this.orientation()]);
  protected readonly viewKey = computed(() =>
    [this.kind(), this.store.centre()?.id, this.generations(), this.orientation()].join('|'),
  );

  readonly #toggledKeys = linkedSignal<
    { viewKey: string; selectedId: string | undefined },
    ReadonlySet<string>
  >({
    source: () => ({ viewKey: this.viewKey(), selectedId: this.store.selected()?.id }),
    computation: ({ viewKey, selectedId }, previous) => {
      const [tree, centre] = [this.store.shownTree(), this.store.shownCentre()];
      const toggledKeys = previous?.source.viewKey === viewKey ? previous.value : noKeys;
      if (!tree || !centre || this.kind() === 'descendants') return toggledKeys;
      const selected = tree.people.get(selectedId ?? '');
      const { father, mother } =
        selected && this.store.hasChosenParents(selected.id) ? parentsOf(tree, selected) : {};
      return revealAncestor(tree, centre, father?.id ?? mother?.id ?? selectedId, {
        generations: this.generations(),
        toggledKeys,
      });
    },
  });

  protected readonly chart = computed(() => {
    const [tree, centre] = [this.store.shownTree(), this.store.shownCentre()];
    return tree && centre
      ? drawChart(this.kind(), tree, centre, {
          orientation: this.orientation(),
          generations: this.generations(),
          toggledKeys: this.#toggledKeys(),
          offersParents: this.editor.canEdit,
        })
      : undefined;
  });
  protected readonly hasDashes = computed(() =>
    Boolean(this.chart()?.links.some(({ isByBirth, isUncertain }) => !isByBirth && !isUncertain)),
  );
  protected readonly hasDots = computed(() =>
    Boolean(this.chart()?.links.some(({ isUncertain }) => isUncertain)),
  );
  protected readonly personOutsideChart = computed(() => {
    const selected = this.store.selected();
    const isShown = this.chart()?.cards.some(({ person }) => person?.id === selected?.id);
    return isShown ? undefined : selected;
  });

  protected readonly selectedPoint = computed(() => {
    const selectedId = this.store.selected()?.id;
    const card = this.chart()?.cards.find(({ person }) => person && person.id === selectedId);
    return card && this.#centreOf(card);
  });

  readonly #router = inject(Router);
  protected readonly panZoom = viewChild(PanZoom);

  protected centreOn(person: Person): void {
    void this.#router.navigate([...this.store.linkTo(this.kind(), person)], {
      queryParamsHandling: 'preserve',
    });
  }

  protected fill({ childId, relation, familyId }: MissingParent): void {
    this.editor.open({ kind: 'relative', personId: childId, relation, familyId });
  }

  protected toggle(key: string): void {
    this.#holdStill(key, () =>
      this.#toggledKeys.update((keys) => {
        const next = new Set(keys);
        if (!next.delete(key)) next.add(key);
        return next;
      }),
    );
  }

  protected swapParents(key: string, { childId, familyId }: OtherParents): void {
    this.#holdStill(key, () => this.store.chooseParents(childId, familyId));
  }

  #holdStill(cardKey: string, change: () => void): void {
    const before = this.#positionOf(cardKey);
    change();
    this.panZoom()?.holdStill(before, this.#positionOf(cardKey));
  }

  #positionOf(cardKey: string): Point {
    const card = this.chart()?.cards.find(
      ({ key, toggles }) => key === cardKey || toggles.some((toggle) => toggle.key === cardKey),
    );
    return card ? this.#centreOf(card) : { x: 0, y: 0 };
  }

  #centreOf({ x, y }: Point): Point {
    const { width, height } = this.cardSize();
    return { x: x + width / 2, y: y + height / 2 };
  }
}
