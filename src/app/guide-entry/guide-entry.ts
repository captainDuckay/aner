import { Component, computed, input } from '@angular/core';
import { findSection } from '../guide/functions';
import { Article } from '../guide/models';
import { Tag } from '../guide/types';
import { Translate } from '../language/translate';
import { TagList } from '../tag-list/tag-list';

@Component({
  selector: 'li[app-guide-entry]',
  imports: [TagList, Translate],
  templateUrl: './guide-entry.html',
  styleUrl: './guide-entry.scss',
})
export class GuideEntry {
  readonly article = input.required<Article>();
  readonly listedUnder = input.required<Tag>();

  protected readonly section = computed(() => findSection(this.article()));
  protected readonly otherTags = computed(() =>
    this.article().tags.filter((tag) => tag !== this.listedUnder()),
  );
}
