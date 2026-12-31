import { Component, inject, input } from '@angular/core';
import { MsrAddIconComponent } from '@captains-chest/material-symbols-rounded-icons/add';
import { Reference } from '../family-tree/models';
import { chooseFiles } from '../file-access/functions';
import { Translate } from '../language/translate';
import { PhotoImport } from '../photo-import/photo-import';
import { addableTypes, attachableTypes } from '../photos/constants';

@Component({
  selector: 'button[app-keep-copy]',
  imports: [MsrAddIconComponent, Translate],
  templateUrl: './keep-copy.html',
  host: { type: 'button', '(click)': 'choose()' },
})
export class KeepCopy {
  readonly reference = input.required<Reference>();

  readonly #import = inject(PhotoImport);

  protected async choose(): Promise<void> {
    const files = await chooseFiles([...addableTypes, ...attachableTypes]);
    if (files.length > 0) await this.#import.keepCopies(this.reference(), files);
  }
}
