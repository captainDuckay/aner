import { Component, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { DateField } from '../date-field/date-field';
import { Sex } from '../family-tree/types';
import { PlaceField } from '../place-field/place-field';
import { PersonDraft } from '../tree-editing/models';

const sexOptions: readonly { readonly value: Sex; readonly label: string }[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'unknown', label: 'Not known' },
];

@Component({
  selector: 'app-person-fields',
  imports: [DateField, FormField, PlaceField],
  templateUrl: './person-fields.html',
  styleUrl: './person-fields.scss',
})
export class PersonFields {
  readonly fields = input.required<FieldTree<PersonDraft>>();

  protected readonly sexOptions = sexOptions;
}
