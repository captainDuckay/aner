import { Component, computed, input } from '@angular/core';
import { MsrDescriptionIconComponent } from '@captains-chest/material-symbols-rounded-icons/description';
import { MsrGroupIconComponent } from '@captains-chest/material-symbols-rounded-icons/group';
import { MsrHelpIconComponent } from '@captains-chest/material-symbols-rounded-icons/help';
import { MsrVerifiedIconComponent } from '@captains-chest/material-symbols-rounded-icons/verified';
import { evidenceExplanations, evidenceLabels } from '../family-tree/constants';
import { Evidence } from '../family-tree/types';
import { translate } from '../language/functions';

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
  host: { '[title]': 'explanation()', '[attr.data-evidence]': 'evidence()' },
})
export class EvidenceMark {
  readonly evidence = input.required<Evidence>();
  readonly isLabelled = input(false);

  protected readonly label = computed(() => translate(evidenceLabels[this.evidence()]));
  protected readonly explanation = computed(() => translate(evidenceExplanations[this.evidence()]));
}
