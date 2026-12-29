import { Component, computed, input } from '@angular/core';
import { translate } from '../language/functions';
import { Marker } from '../world-map/models';
import { NameSide } from '../world-map/types';

@Component({
  selector: 'button[app-place-marker]',
  templateUrl: './place-marker.html',
  styleUrl: './place-marker.scss',
  host: {
    type: 'button',
    '[style.left.px]': 'marker().point.x',
    '[style.top.px]': 'marker().point.y',
    '[style.--diameter.px]': 'marker().radius * 2',
    '[attr.data-line]': 'marker().place.line',
    '[attr.aria-label]': 'label()',
    '[attr.aria-pressed]': 'isChosen()',
    '[class.is-dimmed]': 'isDimmed()',
  },
})
export class PlaceMarker {
  readonly marker = input.required<Marker>();
  readonly nameSide = input<NameSide>();
  readonly isChosen = input(false);
  readonly isDimmed = input(false);

  protected readonly label = computed(() => {
    const { name, personIds } = this.marker().place;
    return `${name}, ${translate('counts.people', { count: personIds.size })}`;
  });
}
