import { Component, computed, input } from '@angular/core';
import { MsrDescriptionIconComponent } from '@captains-chest/material-symbols-rounded-icons/description';
import { MsrGroupIconComponent } from '@captains-chest/material-symbols-rounded-icons/group';
import { MsrHelpIconComponent } from '@captains-chest/material-symbols-rounded-icons/help';
import { MsrVerifiedIconComponent } from '@captains-chest/material-symbols-rounded-icons/verified';
import { evidenceExplanations, evidenceLabels } from '../family-tree/constants';
import { Evidence } from '../family-tree/types';
import { translate } from '../language/functions';
import { TranslationKey } from '../language/types';

@Component({
  selector: 'app-evidence-mark',
  imports: [
    MsrDescriptionIconComponent,
    MsrGroupIconComponent,
    MsrHelpIconComponent,
    MsrVerifiedIconComponent,
  ],
  templateUrl: './evidence-mark.html',
  styleUrl: './evidence-mark.scss',
  host: { '[attr.title]': 'explanation() || null', '[attr.data-evidence]': 'evidence()' },
})
export class EvidenceMark {
  readonly evidence = input.required<Evidence | undefined>();
  readonly isLabelled = input(false);

  protected readonly label = computed(() => this.#translate(evidenceLabels));
  protected readonly explanation = computed(() => this.#translate(evidenceExplanations));

  #translate(texts: Readonly<Record<Evidence, TranslationKey>>): string {
    const evidence = this.evidence();
    return evidence ? translate(texts[evidence]) : '';
  }
}
