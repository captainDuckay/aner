import { Component, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrBarChartIconComponent } from '@captains-chest/material-symbols-rounded-icons/bar-chart';
import { MsrBook2IconComponent } from '@captains-chest/material-symbols-rounded-icons/book-2';
import { MsrGroupIconComponent } from '@captains-chest/material-symbols-rounded-icons/group';
import { MsrHistory2IconComponent } from '@captains-chest/material-symbols-rounded-icons/history-2';
import { MsrLibraryBooksIconComponent } from '@captains-chest/material-symbols-rounded-icons/library-books';
import { MsrSettingsIconComponent } from '@captains-chest/material-symbols-rounded-icons/settings';
import { MsrUnfoldMoreIconComponent } from '@captains-chest/material-symbols-rounded-icons/unfold-more';
import { isSince, listAdditions } from '../additions/functions';
import { currentLocale, translate } from '../language/functions';
import { Translate } from '../language/translate';
import { NewMark } from '../new-mark/new-mark';
import { LastLook } from '../published-site/last-look';
import { PublishedFiles } from '../published-site/published-files';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-published-menu',
  imports: [
    MsrBarChartIconComponent,
    MsrBook2IconComponent,
    MsrGroupIconComponent,
    MsrHistory2IconComponent,
    MsrLibraryBooksIconComponent,
    MsrSettingsIconComponent,
    MsrUnfoldMoreIconComponent,
    NewMark,
    RouterLink,
    Translate,
  ],
  templateUrl: './published-menu.html',
  styleUrl: '../tree-menu/tree-menu.scss',
})
export class PublishedMenu {
  readonly #store = inject(TreeStore);
  readonly #document = inject(TreeDocument);
  readonly #entry = this.#document.entry;
  readonly #lastLook = inject(LastLook);
  readonly #files = inject(PublishedFiles);

  protected readonly hasPersonPages = resource({ loader: () => this.#files.hasPersonPages() });
  protected readonly title = computed(() => this.#entry()?.title);
  protected readonly published = computed(() =>
    translate('publishedTree.updated', {
      date: new Date(this.#entry()?.changedAt ?? 0).toLocaleDateString(currentLocale(), {
        dateStyle: 'medium',
      }),
    }),
  );
  readonly #additions = computed(() => {
    const tree = this.#document.tree();
    return tree ? listAdditions(this.#document.records(), tree) : [];
  });
  protected readonly hasAdditions = computed(() => this.#additions().length > 0);
  protected readonly hasNews = computed(() => {
    const since = this.#lastLook.since() ?? Number.POSITIVE_INFINITY;
    return this.#lastLook.hasNews() && this.#additions().some(({ date }) => isSince(date, since));
  });
  protected readonly links = computed(() => ({
    book: this.#store.linkTo('book', this.#store.centre()),
    additions: this.#store.linkTo('additions'),
    sources: this.#store.linkTo('sources'),
    numbers: this.#store.linkTo('numbers'),
  }));
}
