import { NgComponentOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrAccountTreeIconComponent } from '@captains-chest/material-symbols-rounded-icons/account-tree';
import { MsrGroupIconComponent } from '@captains-chest/material-symbols-rounded-icons/group';
import { MsrSignpostIconComponent } from '@captains-chest/material-symbols-rounded-icons/signpost';
import { MsrTimelineIconComponent } from '@captains-chest/material-symbols-rounded-icons/timeline';
import { chartViews } from '../tree-route/constants';
import { TreeRoute } from '../tree-route/tree-route';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'nav[app-main-nav]',
  imports: [NgComponentOutlet, RouterLink],
  templateUrl: './main-nav.html',
  styleUrl: './main-nav.scss',
})
export class MainNav {
  readonly #store = inject(TreeStore);
  readonly #route = inject(TreeRoute);

  readonly #chartView = computed(() => {
    const view = this.#route.lastChartView();
    return chartViews.includes(view) ? view : chartViews[0];
  });

  protected readonly items = computed(() => {
    const current = this.#route.view();
    const focus = this.#store.focus();
    return [
      {
        label: 'Tree',
        icon: MsrAccountTreeIconComponent,
        view: this.#chartView(),
        isActive: chartViews.includes(current),
      },
      {
        label: 'Timeline',
        icon: MsrTimelineIconComponent,
        view: 'timeline',
        isActive: current === 'timeline',
      },
      {
        label: 'People',
        icon: MsrGroupIconComponent,
        view: 'people',
        isActive: current === 'people',
      },
      {
        label: 'Next steps',
        icon: MsrSignpostIconComponent,
        view: 'next',
        isActive: current === 'next',
      },
    ].map((item) => ({ ...item, link: this.#store.linkTo(item.view, focus) }));
  });
}
