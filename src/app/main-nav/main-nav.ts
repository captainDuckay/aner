import { NgComponentOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrAccountTreeIconComponent } from '@captains-chest/material-symbols-rounded-icons/account-tree';
import { MsrGroupIconComponent } from '@captains-chest/material-symbols-rounded-icons/group';
import { MsrLocationOnIconComponent } from '@captains-chest/material-symbols-rounded-icons/location-on';
import { MsrSignpostIconComponent } from '@captains-chest/material-symbols-rounded-icons/signpost';
import { MsrTimelineIconComponent } from '@captains-chest/material-symbols-rounded-icons/timeline';
import { Editor } from '../editor/editor';
import { translate } from '../language/functions';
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
  readonly #editor = inject(Editor);
  readonly #store = inject(TreeStore);
  readonly #route = inject(TreeRoute);

  readonly #chartView = computed(() => {
    const view = this.#route.lastChartView();
    return chartViews.includes(view) ? view : chartViews[0];
  });

  protected readonly items = computed(() => {
    const current = this.#route.view();
    const centre = this.#store.centre();
    return [
      {
        label: translate('common.tree'),
        icon: MsrAccountTreeIconComponent,
        view: this.#chartView(),
        isActive: chartViews.includes(current),
      },
      {
        label: translate('common.timeline'),
        icon: MsrTimelineIconComponent,
        view: 'timeline',
        isActive: current === 'timeline',
      },
      {
        label: translate('common.places'),
        icon: MsrLocationOnIconComponent,
        view: 'places',
        isActive: current === 'places',
      },
      {
        label: translate('common.people'),
        icon: MsrGroupIconComponent,
        view: 'people',
        isActive: current === 'people',
      },
      {
        label: translate('common.nextSteps'),
        icon: MsrSignpostIconComponent,
        view: 'next',
        isActive: current === 'next',
      },
    ]
      .filter(({ view }) => this.#editor.canEdit || view !== 'next')
      .map((item) => ({ ...item, link: this.#store.linkTo(item.view, centre) }));
  });
}
