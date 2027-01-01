import { Component, computed, input } from '@angular/core';
import { translate } from '../language/functions';
import { PageHeading } from './models';

@Component({
  selector: 'nav[app-page-contents]',
  templateUrl: './page-contents.html',
  styleUrl: './page-contents.scss',
  host: { '[attr.aria-label]': 'label()' },
})
export class PageContents {
  readonly headings = input.required<readonly PageHeading[]>();

  protected readonly label = computed(() => translate('guide.onThisPage'));
}
