import { NgComponentOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrAccountTreeIconComponent } from '@captains-chest/material-symbols-rounded-icons/account-tree';
import { MsrFamilyHistoryIconComponent } from '@captains-chest/material-symbols-rounded-icons/family-history';
import { MsrHubIconComponent } from '@captains-chest/material-symbols-rounded-icons/hub';
import { MsrLanIconComponent } from '@captains-chest/material-symbols-rounded-icons/lan';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { TreeRoute } from '../tree-route/tree-route';
import { TreeStore } from '../tree-store/tree-store';

const charts = [
  { view: 'ancestors', label: 'common.ancestors', icon: MsrAccountTreeIconComponent },
  { view: 'fan', label: 'common.fan', icon: MsrHubIconComponent },
  { view: 'hourglass', label: 'common.bothWays', icon: MsrFamilyHistoryIconComponent },
  { view: 'descendants', label: 'common.descendants', icon: MsrLanIconComponent },
] as const;

@Component({
  selector: 'nav[app-chart-switch]',
  imports: [Translate, NgComponentOutlet, RouterLink],
  templateUrl: './chart-switch.html',
  styleUrl: './chart-switch.scss',
  host: { class: 'switch', '[attr.aria-label]': 'label()' },
})
export class ChartSwitch {
  readonly #route = inject(TreeRoute);
  readonly #store = inject(TreeStore);

  protected readonly label = computed(() => translate('chartSwitch.kindOfChart'));
  protected readonly items = computed(() =>
    charts.map((chart) => ({
      ...chart,
      isActive: chart.view === this.#route.view(),
      link: this.#store.linkTo(chart.view, this.#store.centre()),
    })),
  );
}
