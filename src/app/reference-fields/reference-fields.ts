import { Component, inject, input, output } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { MsrCloseIconComponent } from '@captains-chest/material-symbols-rounded-icons/close';
import { Translate } from '../language/translate';
import { Suggestions } from '../suggestions/suggestions';
import { ReferenceDraft } from '../tree-editing/models';

@Component({
  selector: 'li[app-reference-fields]',
  imports: [FormField, MsrCloseIconComponent, Translate],
  templateUrl: './reference-fields.html',
  styleUrl: './reference-fields.scss',
})
export class ReferenceFields {
  readonly fields = input.required<FieldTree<ReferenceDraft>>();
  readonly position = input.required<number>();
  readonly remove = output();

  protected readonly sources = inject(Suggestions).sources;
}
