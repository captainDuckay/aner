import { Component, input, model } from '@angular/core';
import { MsrAddIconComponent } from '@captains-chest/material-symbols-rounded-icons/add';
import { MsrRemoveIconComponent } from '@captains-chest/material-symbols-rounded-icons/remove';
import { Translate } from '../language/translate';

@Component({
  selector: 'app-number-stepper',
  imports: [MsrAddIconComponent, MsrRemoveIconComponent, Translate],
  templateUrl: './number-stepper.html',
  styleUrl: './number-stepper.scss',
  host: { role: 'group', '[attr.aria-label]': 'label()' },
})
export class NumberStepper {
  readonly label = input.required<string>();
  readonly min = input(1);
  readonly max = input.required<number>();
  readonly value = model.required<number>();

  protected change(step: 1 | -1): void {
    this.value.update((value) => Math.min(Math.max(value + step, this.min()), this.max()));
  }
}
