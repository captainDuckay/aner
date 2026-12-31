import { Component } from '@angular/core';
import { EssayPart } from '../essay-part/essay-part';
import { Translate } from '../language/translate';
import { Logo } from '../logo/logo';
import { SettingsButton } from '../settings-button/settings-button';
import { SiteFooter } from '../site-footer/site-footer';
import { StoryArt } from '../story-art/story-art';
import { closing, opening, parts } from './constants';

@Component({
  selector: 'app-why-i-made-aner',
  imports: [EssayPart, Logo, SettingsButton, SiteFooter, StoryArt, Translate],
  templateUrl: './why-i-made-aner.html',
  styleUrl: './why-i-made-aner.scss',
})
export class WhyIMadeAner {
  protected readonly opening = opening;
  protected readonly parts = parts;
  protected readonly closing = closing;
}
