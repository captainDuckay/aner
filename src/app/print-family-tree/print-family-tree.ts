import { Component, computed } from '@angular/core';
import { describeGeneration } from '../kinship/functions';
import { PagePath } from '../language/page-path';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { Screenshot } from '../screenshot/screenshot';
import { chartPapers } from './constants';
import { countAncestors } from './functions';

@Component({
  selector: 'app-print-family-tree',
  imports: [PagePath, Phrase, Reading, Screenshot, Translate],
  templateUrl: './print-family-tree.html',
  styleUrl: './print-family-tree.scss',
})
export class PrintFamilyTree {
  protected readonly papers = computed(() =>
    chartPapers.map(({ generation, ...paper }) => ({
      ...paper,
      goesBackTo: describeGeneration(generation),
      ancestors: countAncestors(generation),
    })),
  );
}
