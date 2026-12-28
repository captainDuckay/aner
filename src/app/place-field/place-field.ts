import { Component, inject, input, model } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { Suggestions } from '../suggestions/suggestions';

let fieldCount = 0;

@Component({
  selector: 'app-place-field',
  templateUrl: './place-field.html',
  styleUrl: './place-field.scss',
})
export class PlaceField implements FormValueControl<string> {
  readonly value = model('');
  readonly label = input('Place');

  protected readonly places = inject(Suggestions).places;
  protected readonly listId = `places-${fieldCount++}`;
}
