import { Component, computed, input } from '@angular/core';
import { findNeighbours } from '../guide/functions';
import { Article } from '../guide/models';
import { currentLocale, translate } from '../language/functions';
import { Translate } from '../language/translate';

@Component({
  selector: 'app-article-end',
  imports: [Translate],
  templateUrl: './article-end.html',
  styleUrl: './article-end.scss',
})
export class ArticleEnd {
  readonly article = input.required<Article>();

  protected readonly neighbours = computed(() => findNeighbours(this.article()));
  protected readonly updated = computed(() =>
    translate('guide.updated', {
      day: new Date(this.article().updated).toLocaleDateString(currentLocale(), {
        dateStyle: 'long',
        timeZone: 'UTC',
      }),
    }),
  );
}
