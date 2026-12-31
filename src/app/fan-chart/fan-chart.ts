import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ChartSettings } from '../chart-settings/chart-settings';
import { ChartToolbar } from '../chart-toolbar/chart-toolbar';
import { EvidenceLegend } from '../evidence-legend/evidence-legend';
import { Person } from '../family-tree/models';
import { centreRadius } from '../fan-layout/constants';
import { drawFan } from '../fan-layout/functions';
import { FanSegment } from '../fan-segment/fan-segment';
import { Translate } from '../language/translate';
import { LineLegend } from '../line-legend/line-legend';
import { NumberStepper } from '../number-stepper/number-stepper';
import { PanZoom } from '../pan-zoom/pan-zoom';
import { TreeStore } from '../tree-store/tree-store';
import { fanAnchor, maxFanGenerations, smallestFanScale } from './constants';

@Component({
  selector: 'app-fan-chart',
  imports: [
    ChartToolbar,
    EvidenceLegend,
    FanSegment,
    LineLegend,
    NumberStepper,
    PanZoom,
    Translate,
  ],
  templateUrl: './fan-chart.html',
  styleUrl: './fan-chart.scss',
})
export class FanChart {
  protected readonly store = inject(TreeStore);
  protected readonly settings = inject(ChartSettings);
  protected readonly maxGenerations = maxFanGenerations;
  protected readonly centreRadius = centreRadius;
  protected readonly anchor = fanAnchor;
  protected readonly smallestScale = smallestFanScale;

  protected readonly generations = computed(() => this.settings.generations().fan);
  protected readonly showsEvidence = computed(() => this.settings.fanColouring() === 'evidence');
  protected readonly viewKey = computed(() => `${this.store.centre()?.id}|${this.generations()}`);
  protected readonly fan = computed(() => {
    const [tree, centre] = [this.store.shownTree(), this.store.shownCentre()];
    return tree && centre ? drawFan(tree, centre, this.generations()) : undefined;
  });

  protected readonly selectedSegment = computed(() => {
    const selectedId = this.store.selected()?.id;
    return this.fan()?.segments.find(({ person }) => person && person.id === selectedId);
  });

  readonly #router = inject(Router);

  protected centreOn(person: Person | undefined): void {
    if (!person) return;
    void this.#router.navigate([...this.store.linkTo('fan', person)], {
      queryParamsHandling: 'preserve',
    });
  }

  protected choose(event: Event, person: Person | undefined): void {
    if (!person) return;
    event.preventDefault();
    this.store.select(person);
  }
}
