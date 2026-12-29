import { Component, computed, input, model } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { interpretDate } from '../dates/functions';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';

let fieldCount = 0;

@Component({
  selector: 'app-date-field',
  imports: [Translate],
  templateUrl: './date-field.html',
  styleUrl: './date-field.scss',
})
export class DateField implements FormValueControl<string> {
  readonly value = model('');
  readonly label = input<string>();

  protected readonly hintId = `date-hint-${fieldCount++}`;
  protected readonly hint = computed(() => {
    const typed = this.value().trim();
    if (!typed) return '';
    const { text, isUnderstood } = interpretDate(typed);
    if (!isUnderstood) return translate('dateField.keptExactlyAsYouWrote');
    return text === typed ? '' : translate('dateField.readAs', { text });
  });
}
