import { Component, computed, inject, signal } from '@angular/core';
import { AdditionEntry } from '../addition-entry/addition-entry';
import { describeLongDay, isSince, limitAdditions, listAdditions } from '../additions/functions';
import { Editor } from '../editor/editor';
import { currentLocale, translate } from '../language/functions';
import { Translate } from '../language/translate';
import { NewMark } from '../new-mark/new-mark';
import { LastLook } from '../published-site/last-look';
import { TreeDocument } from '../tree-document/tree-document';

const additionsPerPage = 40;

@Component({
  selector: 'app-additions-page',
  imports: [AdditionEntry, NewMark, Translate],
  templateUrl: './additions-page.html',
  styleUrl: './additions-page.scss',
})
export class AdditionsPage {
  protected readonly editor = inject(Editor);
  readonly #document = inject(TreeDocument);
  readonly #lastLook = inject(LastLook, { optional: true });

  readonly #all = computed(() => {
    const tree = this.#document.tree();
    return tree ? listAdditions(this.#document.records(), tree) : [];
  });
  readonly #limit = signal(additionsPerPage);
  protected readonly days = computed(() => {
    const since = this.#lastLook?.since();
    return limitAdditions(this.#all(), this.#limit()).map(({ key, date, additions }) => ({
      key,
      name: describeLongDay(date),
      isNew: since !== undefined && isSince(date, since),
      additions,
    }));
  });
  protected readonly hiddenCount = computed(
    () =>
      this.#all().reduce((sum, { additions }) => sum + additions.length, 0) -
      this.days().reduce((sum, { additions }) => sum + additions.length, 0),
  );
  protected readonly newSince = computed(() => {
    const since = this.#lastLook?.since();
    if (since === undefined || !this.days().some(({ isNew }) => isNew)) return '';
    const date = new Date(since).toLocaleDateString(currentLocale(), { dateStyle: 'long' });
    return translate('additions.newSince', { date });
  });

  constructor() {
    void this.#lastLook?.look();
  }

  protected showMore(): void {
    this.#limit.update((limit) => limit + additionsPerPage);
  }
}
