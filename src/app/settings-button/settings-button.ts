import { Component } from '@angular/core';
import { MsrSettingsIconComponent } from '@captains-chest/material-symbols-rounded-icons/settings';
import { Translate } from '../language/translate';

@Component({
  selector: 'button[app-settings-button]',
  imports: [MsrSettingsIconComponent, Translate],
  templateUrl: './settings-button.html',
  styleUrl: './settings-button.scss',
  host: { type: 'button', popovertarget: 'settings' },
})
export class SettingsButton {}
