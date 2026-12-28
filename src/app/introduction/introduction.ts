import { Component, inject } from '@angular/core';
import { FanPreview } from '../fan-preview/fan-preview';
import { OpenChoices } from '../open-choices/open-choices';
import { TreeImport } from '../tree-import/tree-import';

@Component({
  selector: 'section[app-introduction]',
  imports: [FanPreview, OpenChoices],
  templateUrl: './introduction.html',
  styleUrl: './introduction.scss',
})
export class Introduction {
  protected readonly import = inject(TreeImport);
}
