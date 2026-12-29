import { Component } from '@angular/core';
import { exportGuides } from '../export-guide/constants';
import { ExportGuide } from '../export-guide/export-guide';
import { PagePath } from '../language/page-path';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { SiteFooter } from '../site-footer/site-footer';
import { principles } from './constants';

@Component({
  selector: 'app-about',
  imports: [PagePath, ExportGuide, Phrase, SiteFooter, Translate],
  templateUrl: './about.html',
  styleUrl: './about.scss',
})
export class About {
  protected readonly guides = exportGuides;
  protected readonly principles = principles;
}
