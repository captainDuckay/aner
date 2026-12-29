import { Component, computed } from '@angular/core';
import { currentLanguage } from '../language/functions';
import { PagePath } from '../language/page-path';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { dictionaries, generationToStartWith, printedCharts } from './constants';
import { listAncestors, listRelations } from './functions';

@Component({
  selector: 'app-cousin-chart',
  imports: [PagePath, Phrase, Reading, Translate],
  templateUrl: './cousin-chart.html',
  styleUrl: './cousin-chart.scss',
})
export class CousinChart {
  protected readonly start = generationToStartWith;
  protected readonly dictionary = computed(() => dictionaries[currentLanguage()]);
  protected readonly printed = computed(() => `templates/${printedCharts[currentLanguage()]}`);
  protected readonly hasLetter = computed(() => currentLanguage() === 'en');
  protected readonly ancestors = computed(listAncestors);
  protected readonly rows = computed(() =>
    listRelations().map((relations, index) => ({
      ancestor: this.ancestors()[index].name,
      relations,
    })),
  );
  protected readonly relations = computed(() => this.rows().flatMap(({ relations }) => relations));
}
