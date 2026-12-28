import { NgComponentOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrAccountTreeIconComponent } from '@captains-chest/material-symbols-rounded-icons/account-tree';
import { MsrFamilyHistoryIconComponent } from '@captains-chest/material-symbols-rounded-icons/family-history';
import { MsrHubIconComponent } from '@captains-chest/material-symbols-rounded-icons/hub';
import { MsrLanIconComponent } from '@captains-chest/material-symbols-rounded-icons/lan';
import { TreeRoute } from '../tree-route/tree-route';
import { TreeStore } from '../tree-store/tree-store';

const charts = [
  { view: 'ancestors', label: 'Ancestors', icon: MsrAccountTreeIconComponent },
  { view: 'fan', label: 'Fan', icon: MsrHubIconComponent },
  { view: 'hourglass', label: 'Both ways', icon: MsrFamilyHistoryIconComponent },
  { view: 'descendants', label: 'Descendants', icon: MsrLanIconComponent },
];

@Component({
  selector: 'nav[app-chart-switch]',
  imports: [NgComponentOutlet, RouterLink],
  templateUrl: './chart-switch.html',
  styleUrl: './chart-switch.scss',
  host: { class: 'switch', 'aria-label': 'Kind of chart' },
})
export class ChartSwitch {
  readonly #route = inject(TreeRoute);
  readonly #store = inject(TreeStore);

  protected readonly items = computed(() =>
    charts.map((chart) => ({
      ...chart,
      isActive: chart.view === this.#route.view(),
      link: this.#store.linkTo(chart.view, this.#store.focus()),
    })),
  );
}
