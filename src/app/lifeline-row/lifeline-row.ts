import { Component, computed, input } from '@angular/core';
import { describeYear } from '../dates/functions';
import { keepInView } from '../keep-in-view/functions';
import { translate } from '../language/functions';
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
    const { isStartKnown, isEndKnown, person } = this.lifeline();
    const era = person.events.find(({ date }) => date?.year !== undefined)?.date?.era;
    const [startYear, endYear] = [this.lifeline().startYear, this.lifeline().endYear].map((year) =>
      describeYear(year, era),
    );
    const start = isStartKnown
      ? translate('lifelineRow.born', { startYear })
      : translate('lifelineRow.firstSeen', { startYear });
    if (!isEndKnown) return translate('lifelineRow.lastSeen', { start, endYear });
    return person.isDeceased ? translate('lifelineRow.died', { start, endYear }) : start;
  });

  constructor() {
    keepInView(this.isSelected);
  }
}
