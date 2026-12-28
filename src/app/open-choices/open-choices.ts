import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OpenFile } from '../open-file/open-file';
import { TreeImport } from '../tree-import/tree-import';

@Component({
  selector: 'app-open-choices',
  imports: [OpenFile, RouterLink],
  templateUrl: './open-choices.html',
  styleUrl: './open-choices.scss',
})
export class OpenChoices {
  protected readonly import = inject(TreeImport);
}
