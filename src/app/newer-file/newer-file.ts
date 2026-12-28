import { Component, inject } from '@angular/core';
import { TreeExport } from '../tree-export/tree-export';

@Component({
  selector: 'app-newer-file',
  templateUrl: './newer-file.html',
  styleUrl: './newer-file.scss',
  host: { role: 'alert' },
})
export class NewerFile {
  protected readonly export = inject(TreeExport);
}
