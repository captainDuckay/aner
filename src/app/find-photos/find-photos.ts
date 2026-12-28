import { Component, Injector, computed, inject } from '@angular/core';
import { MsrFolderMatchIconComponent } from '@captains-chest/material-symbols-rounded-icons/folder-match';
import { chooseFiles } from '../file-access/functions';
import { Photos } from '../photos/photos';
import { countOf } from '../text/functions';

@Component({
  selector: 'button[app-find-photos]',
  imports: [MsrFolderMatchIconComponent],
  templateUrl: './find-photos.html',
  host: { type: 'button', '(click)': 'find()' },
})
export class FindPhotos {
  readonly #injector = inject(Injector);
  readonly #photos = inject(Photos);

  protected readonly label = computed(
    () => `Find ${countOf(this.#photos.missing().length, 'missing photo', 'missing photos')}`,
  );

  protected async find(): Promise<void> {
    const files = await chooseFiles('folder');
    if (files.length === 0) return;
    const { PhotoImport } = await import('../photo-import/photo-import');
    await this.#injector.get(PhotoImport).findMissing(files);
  }
}
