import { Component, computed, inject } from '@angular/core';
import { MsrCheckIconComponent } from '@captains-chest/material-symbols-rounded-icons/check';
import { MsrDownloadIconComponent } from '@captains-chest/material-symbols-rounded-icons/download';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeExport } from '../tree-export/tree-export';

@Component({
  selector: 'app-save-status',
  imports: [MsrCheckIconComponent, MsrDownloadIconComponent],
  templateUrl: './save-status.html',
  styleUrl: './save-status.scss',
})
export class SaveStatus {
  protected readonly document = inject(TreeDocument);
  protected readonly export = inject(TreeExport);

  protected readonly keptIn = computed(
    () => this.export.linkedFileName() ?? this.document.entry()?.fileName ?? '',
  );
  protected readonly state = computed(() => {
    if (this.document.hasSaveFailed()) return 'Not stored';
    return this.export.onlyLacksPhotos() ? 'Photos only here' : 'Only in this browser';
  });
  protected readonly explanation = computed(() =>
    this.document.hasSaveFailed()
      ? 'This browser could not store your latest changes. Save the file now, before you close the page.'
      : 'Your changes are stored in this browser. Browsers can clear what they store, so save the file when you are done.',
  );
}
