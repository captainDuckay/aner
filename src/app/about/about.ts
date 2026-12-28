import { Component } from '@angular/core';
import { ExportGuide } from '../export-guide/export-guide';
import { exportGuides } from '../export-guide/constants';
import { principles, sourceUrl } from './constants';

@Component({
  selector: 'app-about',
  imports: [ExportGuide],
  templateUrl: './about.html',
  styleUrl: './about.scss',
})
export class About {
  protected readonly guides = exportGuides;
  protected readonly principles = principles;
  protected readonly sourceUrl = sourceUrl;
}
