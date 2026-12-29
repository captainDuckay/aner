import { Component, inject, input, output } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { MsrCloseIconComponent } from '@captains-chest/material-symbols-rounded-icons/close';
import { Translate } from '../language/translate';
import { Suggestions } from '../suggestions/suggestions';
import { CitationDraft } from '../tree-editing/models';

@Component({
  selector: 'li[app-citation-fields]',
  imports: [FormField, MsrCloseIconComponent, Translate],
  templateUrl: './citation-fields.html',
  styleUrl: './citation-fields.scss',
})
export class CitationFields {
  readonly fields = input.required<FieldTree<CitationDraft>>();
  readonly position = input.required<number>();
  readonly remove = output();

  protected readonly sources = inject(Suggestions).sources;
}
