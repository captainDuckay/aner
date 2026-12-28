import { Component, computed, input, model } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { interpretDate } from '../dates/functions';

let fieldCount = 0;

@Component({
  selector: 'app-date-field',
  templateUrl: './date-field.html',
  styleUrl: './date-field.scss',
})
export class DateField implements FormValueControl<string> {
  readonly value = model('');
  readonly label = input('Date');

  protected readonly hintId = `date-hint-${fieldCount++}`;
  protected readonly hint = computed(() => {
    const typed = this.value().trim();
    if (!typed) return '';
    const { text, isUnderstood } = interpretDate(typed);
    if (!isUnderstood) return 'Kept exactly as you wrote it';
    return text === typed ? '' : `Read as ${text}`;
  });
}
