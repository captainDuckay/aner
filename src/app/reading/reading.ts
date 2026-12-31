import { Component, input } from '@angular/core';
import { FamilyLine } from '../kinship/types';
import { Logo } from '../logo/logo';
import { SettingsButton } from '../settings-button/settings-button';
import { SiteFooter } from '../site-footer/site-footer';

export type ReadingWidth = 'article' | 'wide';

@Component({
  selector: 'app-reading',
  imports: [Logo, SettingsButton, SiteFooter],
  templateUrl: './reading.html',
  styleUrl: './reading.scss',
  host: {
    '[attr.data-line]': 'accent()',
    '[attr.data-width]': 'width()',
  },
})
export class Reading {
  readonly heading = input.required<string>();
  readonly introduction = input.required<string>();
  readonly accent = input<FamilyLine>('ff');
  readonly width = input<ReadingWidth>('article');
}
