import { Component, computed, input } from '@angular/core';
import { MsrChevronRightIconComponent } from '@captains-chest/material-symbols-rounded-icons/chevron-right';
import { Article, GuideSection } from '../guide/models';
import { Translate } from '../language/translate';

@Component({
  selector: 'details[app-menu-section]',
  imports: [MsrChevronRightIconComponent, Translate],
  templateUrl: './menu-section.html',
  styleUrl: './menu-section.scss',
  host: { '[attr.open]': "isCurrent() ? '' : null" },
})
export class MenuSection {
  readonly section = input.required<GuideSection>();
  readonly current = input<Article>();

  protected readonly isCurrent = computed(() =>
    this.section().articles.some((article) => article === this.current()),
  );
}
