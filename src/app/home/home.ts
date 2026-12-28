import { Component, inject } from '@angular/core';
import { ExportGuide } from '../export-guide/export-guide';
import { exportGuides } from '../export-guide/constants';
import { Introduction } from '../introduction/introduction';
import { TreeArchive } from '../tree-archive/tree-archive';
import { YourTrees } from '../your-trees/your-trees';
import { principles, sourceUrl } from './constants';

@Component({
  selector: 'app-home',
  imports: [ExportGuide, Introduction, YourTrees],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  protected readonly archive = inject(TreeArchive);
  protected readonly guides = exportGuides;
  protected readonly principles = principles;
  protected readonly sourceUrl = sourceUrl;
}
