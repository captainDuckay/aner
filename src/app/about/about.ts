import { Component } from '@angular/core';
import { ExportGuide } from '../export-guide/export-guide';
import { exportGuides } from '../export-guide/constants';
import { SiteFooter } from '../site-footer/site-footer';
import { principles } from './constants';

@Component({
  selector: 'app-about',
  imports: [ExportGuide, SiteFooter],
  templateUrl: './about.html',
  styleUrl: './about.scss',
})
export class About {
  protected readonly guides = exportGuides;
  protected readonly principles = principles;
}
