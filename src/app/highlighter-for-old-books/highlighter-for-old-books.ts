import { Component, computed } from '@angular/core';
import { MsrPlayArrowIconComponent } from '@captains-chest/material-symbols-rounded-icons/play-arrow';
import { MsrStopIconComponent } from '@captains-chest/material-symbols-rounded-icons/stop';
import { picturePath } from '../language/functions';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { Screenshot } from '../screenshot/screenshot';

@Component({
  selector: 'app-highlighter-for-old-books',
  imports: [
    MsrPlayArrowIconComponent,
    MsrStopIconComponent,
    Phrase,
    Reading,
    Screenshot,
    Translate,
  ],
  templateUrl: './highlighter-for-old-books.html',
  styleUrl: './highlighter-for-old-books.scss',
})
export class HighlighterForOldBooks {
  protected readonly clip = computed(() => picturePath('marks-clip.avif'));
}
