import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrBarChartIconComponent } from '@captains-chest/material-symbols-rounded-icons/bar-chart';
import { MsrBook2IconComponent } from '@captains-chest/material-symbols-rounded-icons/book-2';
import { MsrInfoIconComponent } from '@captains-chest/material-symbols-rounded-icons/info';
import { MsrLibraryBooksIconComponent } from '@captains-chest/material-symbols-rounded-icons/library-books';
import { MsrSettingsIconComponent } from '@captains-chest/material-symbols-rounded-icons/settings';
import { MsrUnfoldMoreIconComponent } from '@captains-chest/material-symbols-rounded-icons/unfold-more';
import { siteAddress } from '../language/constants';
import { currentLocale, translate } from '../language/functions';
import { Translate } from '../language/translate';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-published-menu',
  imports: [
    MsrBarChartIconComponent,
    MsrBook2IconComponent,
    MsrInfoIconComponent,
    MsrLibraryBooksIconComponent,
    MsrSettingsIconComponent,
    MsrUnfoldMoreIconComponent,
    RouterLink,
    Translate,
  ],
  templateUrl: './published-menu.html',
  styleUrl: '../tree-menu/tree-menu.scss',
})
export class PublishedMenu {
  readonly #store = inject(TreeStore);
  readonly #entry = inject(TreeDocument).entry;

  protected readonly anerAddress = siteAddress;
  protected readonly title = computed(() => this.#entry()?.title);
  protected readonly published = computed(() =>
    translate('publishedTree.updated', {
      date: new Date(this.#entry()?.changedAt ?? 0).toLocaleDateString(currentLocale(), {
        dateStyle: 'long',
      }),
    }),
  );
  protected readonly links = computed(() => ({
    book: this.#store.linkTo('book', this.#store.focus()),
    sources: this.#store.linkTo('sources'),
    numbers: this.#store.linkTo('numbers'),
  }));
}
