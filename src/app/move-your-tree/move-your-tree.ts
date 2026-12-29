import { Component } from '@angular/core';
import { exportGuides } from '../export-guide/constants';
import { PagePath } from '../language/page-path';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';

@Component({
  selector: 'app-move-your-tree',
  imports: [PagePath, Phrase, Reading, Translate],
  templateUrl: './move-your-tree.html',
  styleUrl: './move-your-tree.scss',
})
export class MoveYourTree {
  protected readonly guides = exportGuides;
}
