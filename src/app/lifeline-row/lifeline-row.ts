import { Component, computed, input } from '@angular/core';
import { keepInView } from '../keep-in-view/functions';
import { Lifeline } from '../lifelines/models';

@Component({
  selector: 'button[app-lifeline-row]',
  templateUrl: './lifeline-row.html',
  styleUrl: './lifeline-row.scss',
  host: {
    type: 'button',
    '[attr.data-line]': 'lifeline().line',
    '[class.is-selected]': 'isSelected()',
    '[class.is-dimmed]': 'isDimmed()',
    '[attr.aria-pressed]': 'isSelected()',
  },
})
export class LifelineRow {
  readonly lifeline = input.required<Lifeline>();
  readonly isSelected = input(false);
  readonly isDimmed = input(false);

  protected readonly description = computed(() => {
    const { startYear, endYear, isStartKnown, isEndKnown } = this.lifeline();
    const start = isStartKnown ? `Born ${startYear}` : `First seen ${startYear}`;
    if (!isEndKnown) return `${start}, last seen ${endYear}`;
    return this.lifeline().person.isDeceased ? `${start}, died ${endYear}` : start;
  });

  constructor() {
    keepInView(this.isSelected);
  }
}
