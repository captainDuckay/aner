import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Translate } from '../language/translate';
import { MainNav } from '../main-nav/main-nav';
import { PersonSummary } from '../person-summary/person-summary';
import { PreviewBar } from '../preview-bar/preview-bar';
import { PublishedHeader } from '../published-header/published-header';
import { defaultView } from '../tree-route/constants';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-published-tree',
  imports: [
    MainNav,
    PersonSummary,
    PreviewBar,
    PublishedHeader,
    RouterLink,
    RouterOutlet,
    Translate,
  ],
  templateUrl: './published-tree.html',
  styleUrl: '../workspace/workspace.scss',
  host: { '(document:keydown.escape)': 'close()' },
})
export class PublishedTree {
  protected readonly store = inject(TreeStore);
  protected readonly startLink = computed(() => this.store.linkTo(defaultView));

  protected close(): void {
    if (this.store.selected() && !document.querySelector(':popover-open')) {
      this.store.select(undefined);
    }
  }
}
