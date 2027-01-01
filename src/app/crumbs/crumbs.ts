import { Component, computed, input } from '@angular/core';
import { guidePath } from '../guide/constants';
import { findSection } from '../guide/functions';
import { Article } from '../guide/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';

@Component({
  selector: 'nav[app-crumbs]',
  imports: [Translate],
  templateUrl: './crumbs.html',
  styleUrl: './crumbs.scss',
  host: { '[attr.aria-label]': 'label()' },
})
export class Crumbs {
  readonly article = input<Article>();
  readonly isTag = input(false);

  protected readonly guideAddress = `${guidePath}/`;
  protected readonly label = computed(() => translate('guide.whereYouAre'));
  protected readonly section = computed(() => {
    const article = this.article();
    return article && findSection(article);
  });
}
