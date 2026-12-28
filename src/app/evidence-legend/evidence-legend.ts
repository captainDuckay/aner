import { Component } from '@angular/core';
import { EvidenceMark } from '../evidence-mark/evidence-mark';
import { evidenceLevels } from '../family-tree/constants';

@Component({
  selector: 'app-evidence-legend',
  imports: [EvidenceMark],
  templateUrl: './evidence-legend.html',
  styleUrl: './evidence-legend.scss',
})
export class EvidenceLegend {
  protected readonly levels = evidenceLevels;
}
