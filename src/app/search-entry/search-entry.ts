import { Component, inject, input } from '@angular/core';
import { MsrEditIconComponent } from '@captains-chest/material-symbols-rounded-icons/edit';
import { Editor } from '../editor/editor';
import { Search } from '../family-tree/models';
import { Translate } from '../language/translate';
import { RichText } from '../rich-text/rich-text';

@Component({
  selector: 'app-search-entry',
  imports: [MsrEditIconComponent, RichText, Translate],
  templateUrl: './search-entry.html',
  styleUrl: './search-entry.scss',
})
export class SearchEntry {
  readonly search = input.required<Search>();
  readonly personId = input.required<string>();

  protected readonly editor = inject(Editor);
}
