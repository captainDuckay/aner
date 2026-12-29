import { Component, computed, inject } from '@angular/core';
import { MsrCheckIconComponent } from '@captains-chest/material-symbols-rounded-icons/check';
import { MsrDownloadIconComponent } from '@captains-chest/material-symbols-rounded-icons/download';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeExport } from '../tree-export/tree-export';

@Component({
  selector: 'app-save-status',
  imports: [MsrCheckIconComponent, MsrDownloadIconComponent, Translate],
  templateUrl: './save-status.html',
  styleUrl: './save-status.scss',
})
export class SaveStatus {
  protected readonly document = inject(TreeDocument);
  protected readonly export = inject(TreeExport);

  protected readonly keptIn = computed(
    () =>
      this.export.linkedFileName() ||
      this.document.entry()?.fileName ||
      translate('saveStatus.yourLastDownload'),
  );
  protected readonly state = computed(() => {
    if (this.document.hasSaveFailed()) return translate('saveStatus.notStored');
    return this.export.onlyLacksPhotos()
      ? translate('saveStatus.photosOnlyHere')
      : translate('saveStatus.onlyInThisBrowser');
  });
  protected readonly explanation = computed(() =>
    this.document.hasSaveFailed()
      ? translate('saveStatus.thisBrowserCouldNotStore')
      : translate('saveStatus.yourChangesAreStoredIn'),
  );
}
