import { Component, input } from '@angular/core';
import { MsrExpandMoreIconComponent } from '@captains-chest/material-symbols-rounded-icons/expand-more';
import { Translate } from '../language/translate';
import { ExportGuideText } from './models';

@Component({
  selector: 'details[app-export-guide]',
  imports: [Translate, MsrExpandMoreIconComponent],
  templateUrl: './export-guide.html',
  styleUrl: './export-guide.scss',
  host: { name: 'export-guide' },
})
export class ExportGuide {
  readonly guide = input.required<ExportGuideText>();
}
