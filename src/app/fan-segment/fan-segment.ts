import { Component, computed, input } from '@angular/core';
import { FanSegment as FanSegmentModel } from '../fan-layout/models';
import { translate } from '../language/functions';

@Component({
  selector: 'g[app-fan-segment]',
  templateUrl: './fan-segment.html',
  styleUrl: './fan-segment.scss',
  host: {
    '[attr.role]': 'isInteractive() ? "button" : null',
    '[attr.tabindex]': 'isInteractive() ? 0 : null',
    '[attr.aria-label]': 'segment().person && description()',
    '[attr.aria-pressed]': 'isInteractive() ? isSelected() : null',
    '[attr.data-line]': 'segment().line',
    '[attr.data-evidence]': 'showsEvidence() ? segment().person?.evidence : null',
    '[class.is-missing]': '!segment().person',
    '[style.--strength]': 'strength()',
  },
})
export class FanSegment {
  readonly segment = input.required<FanSegmentModel>();
  readonly isSelected = input(false);
  readonly showsEvidence = input(false);
  readonly isDecorative = input(false);

  protected readonly isInteractive = computed(
    () => this.segment().person !== undefined && !this.isDecorative(),
  );
  protected readonly strength = computed(
    () => `${34 - Math.min(this.segment().generation, 8) * 2.5}%`,
  );
  protected readonly labels = computed(() =>
    this.segment().labels.map((label, index) => ({
      ...label,
      arcId: `fan-${this.segment().key}-${index}`,
    })),
  );
  protected readonly description = computed(() => {
    const { person, isUncertain } = this.segment();
    if (!person) return translate('common.notKnown');
    const described = `${person.name} ${person.lifespan}`.trim();
    return isUncertain ? `${described}, ${translate('parentDoubt.uncertain')}` : described;
  });
}
