import { Component, input } from '@angular/core';
import { StoryScene } from './models';

@Component({
  selector: 'app-story-art',
  templateUrl: './story-art.html',
  styleUrl: './story-art.scss',
  host: {
    'aria-hidden': 'true',
    '[attr.data-scene]': 'scene()',
  },
})
export class StoryArt {
  readonly scene = input.required<StoryScene>();
}
