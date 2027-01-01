import { Component, input } from '@angular/core';
import { Translate } from '../language/translate';
import { SettingsButton } from '../settings-button/settings-button';

@Component({
  selector: 'div[app-site-menu]',
  imports: [SettingsButton, Translate],
  templateUrl: './site-menu.html',
  styleUrl: './site-menu.scss',
})
export class SiteMenu {
  readonly isInGuide = input(false);
}
