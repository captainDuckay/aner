import { Component, input } from '@angular/core';
import { Logo } from '../logo/logo';
import { SettingsButton } from '../settings-button/settings-button';
import { SiteFooter } from '../site-footer/site-footer';

@Component({
  selector: 'app-reading',
  imports: [Logo, SettingsButton, SiteFooter],
  templateUrl: './reading.html',
  styleUrl: './reading.scss',
})
export class Reading {
  readonly heading = input.required<string>();
  readonly introduction = input.required<string>();
}
