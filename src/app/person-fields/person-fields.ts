import { Component, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { DateField } from '../date-field/date-field';
import { Sex } from '../family-tree/types';
import { Translate } from '../language/translate';
import { TranslationKey } from '../language/types';
import { PlaceField } from '../place-field/place-field';
import { PersonDraft } from '../tree-editing/models';

const sexOptions: readonly { readonly value: Sex; readonly label: TranslationKey }[] = [
  { value: 'female', label: 'personFields.female' },
  { value: 'male', label: 'personFields.male' },
  { value: 'unknown', label: 'common.notKnown' },
];

@Component({
  selector: 'app-person-fields',
  imports: [DateField, FormField, PlaceField, Translate],
  templateUrl: './person-fields.html',
  styleUrl: './person-fields.scss',
})
export class PersonFields {
  readonly fields = input.required<FieldTree<PersonDraft>>();

  protected readonly sexOptions = sexOptions;
}
