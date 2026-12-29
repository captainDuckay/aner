import { Component, input } from '@angular/core';
import { SettingsButton } from '../settings-button/settings-button';
import { SiteFooter } from '../site-footer/site-footer';

@Component({
  selector: 'app-reading',
  imports: [SettingsButton, SiteFooter],
  templateUrl: './reading.html',
  styleUrl: './reading.scss',
})
export class Reading {
  readonly heading = input.required<string>();
  readonly introduction = input.required<string>();
}
