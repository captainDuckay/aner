import { Component, computed, input } from '@angular/core';
import { MsrExpandMoreIconComponent } from '@captains-chest/material-symbols-rounded-icons/expand-more';
import { findSection } from '../guide/functions';
import { Article } from '../guide/models';
import { sections } from '../guide/sections';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { MenuSection } from '../menu-section/menu-section';

@Component({
  selector: 'nav[app-guide-menu]',
  imports: [MenuSection, MsrExpandMoreIconComponent, Translate],
  templateUrl: './guide-menu.html',
  styleUrl: './guide-menu.scss',
  host: { '[attr.aria-label]': 'label()' },
})
export class GuideMenu {
  readonly current = input<Article>();

  protected readonly sections = sections;
  protected readonly section = computed(() => {
    const current = this.current();
    return current && findSection(current);
  });
  protected readonly label = computed(() => translate('guide.menu'));
}
