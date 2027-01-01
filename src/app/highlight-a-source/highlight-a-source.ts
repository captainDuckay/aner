import { Component, computed } from '@angular/core';
import { MsrPlayArrowIconComponent } from '@captains-chest/material-symbols-rounded-icons/play-arrow';
import { MsrStopIconComponent } from '@captains-chest/material-symbols-rounded-icons/stop';
import { picturePath } from '../language/functions';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { Screenshot } from '../screenshot/screenshot';

@Component({
  selector: 'app-highlight-a-source',
  imports: [
    MsrPlayArrowIconComponent,
    MsrStopIconComponent,
    Phrase,
    Reading,
    Screenshot,
    Translate,
  ],
  templateUrl: './highlight-a-source.html',
  styleUrl: './highlight-a-source.scss',
})
export class HighlightASource {
  protected readonly clip = computed(() => picturePath('highlight-clip.avif'));
}
