import { Component, computed, input } from '@angular/core';
import { findSection } from '../guide/functions';
import { Article } from '../guide/models';
import { Translate } from '../language/translate';

@Component({
  selector: 'li[app-guide-entry]',
  imports: [Translate],
  templateUrl: './guide-entry.html',
  styleUrl: './guide-entry.scss',
  host: { '[attr.data-line]': 'section()?.line' },
})
export class GuideEntry {
  readonly article = input.required<Article>();

  protected readonly section = computed(() => findSection(this.article()));
}
