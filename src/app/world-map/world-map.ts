import { Component, computed, inject, input, output, viewChild } from '@angular/core';
import { boundsAround, findHeartland } from '../family-places/functions';
import { FamilyPlace } from '../family-places/models';
import { Translate } from '../language/translate';
import { PanZoom } from '../pan-zoom/pan-zoom';
import { Point } from '../pan-zoom/models';
import { PlaceMarker } from '../place-marker/place-marker';
import { mapLimits } from './constants';
import { drawJourney, findRoomForNames, listMarkers, roundScale } from './functions';
import { MapFiles } from './map-files';

@Component({
  selector: 'app-world-map',
  imports: [PanZoom, PlaceMarker, Translate],
  templateUrl: './world-map.html',
  styleUrl: './world-map.scss',
})
export class WorldMap {
  readonly places = input.required<readonly FamilyPlace[]>();
  readonly viewKey = input.required<string>();
  readonly chosenKey = input<string>();
  readonly personId = input<string>();
  readonly journey = input<readonly Point[]>([]);
  readonly choose = output<string>();

  protected readonly files = inject(MapFiles);
  protected readonly limits = mapLimits;
  protected readonly markers = computed(() => listMarkers(this.places()));
  protected readonly bounds = computed(() =>
    boundsAround(this.markers().map(({ point }) => point)),
  );
  protected readonly startBounds = computed(() => findHeartland(this.places()));
  protected readonly path = computed(() => drawJourney(this.journey()));
  protected readonly target = computed(
    () => this.markers().find(({ place }) => place.key === this.chosenKey())?.point,
  );

  protected readonly panZoom = viewChild(PanZoom);
  readonly #nameScale = computed(() => roundScale(this.panZoom()?.scale() ?? 1));
  protected readonly nameSides = computed(() =>
    findRoomForNames(this.markers(), this.#nameScale()),
  );
}
