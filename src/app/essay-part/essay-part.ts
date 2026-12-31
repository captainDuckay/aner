import { Component, input } from '@angular/core';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { sourceUrl } from '../site-footer/constants';
import { StoryArt } from '../story-art/story-art';
import { EssayPart as Part } from './models';

@Component({
  selector: 'section[app-essay-part]',
  imports: [Phrase, StoryArt, Translate],
  templateUrl: './essay-part.html',
  styleUrl: './essay-part.scss',
  host: {
    '[attr.data-layout]': 'part().layout',
    '[attr.data-line]': 'part().accent',
  },
})
export class EssayPart {
  readonly part = input.required<Part>();
  protected readonly links = { link: sourceUrl };
}
