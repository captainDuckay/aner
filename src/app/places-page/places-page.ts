import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { ChartToolbar } from '../chart-toolbar/chart-toolbar';
import {
  describeYears,
  findFamilyPlaces,
  findHomeCountry,
  findJourney,
} from '../family-places/functions';
import { FamilyMember, FamilyPlace } from '../family-places/models';
import { ancestorsOf } from '../kinship/functions';
import { Translate } from '../language/translate';
import { LineLegend } from '../line-legend/line-legend';
import { PlaceDetails } from '../place-details/place-details';
import { TreeStore } from '../tree-store/tree-store';
import { MapFiles } from '../world-map/map-files';
import { WorldMap } from '../world-map/world-map';

@Component({
  selector: 'app-places-page',
  imports: [ChartToolbar, LineLegend, PlaceDetails, Translate, WorldMap],
  templateUrl: './places-page.html',
  styleUrl: './places-page.scss',
})
export class PlacesPage {
  protected readonly store = inject(TreeStore);
  protected readonly files = inject(MapFiles);
  protected readonly showsEveryone = signal(false);
  protected readonly describeYears = describeYears;

  readonly #members = computed<readonly FamilyMember[]>(() => {
    const [tree, centre] = [this.store.shownTree(), this.store.shownCentre()];
    if (!tree || !centre) return [];
    const ancestors = ancestorsOf(tree, centre);
    const lines = new Map(ancestors.map(({ person, line }) => [person.id, line]));
    const selected = tree.people.get(this.store.selected()?.id ?? '');
    const people = this.showsEveryone()
      ? [...tree.people.values()]
      : ancestors.map(({ person }) => person);
    return [...new Set(selected ? [...people, selected] : people)].map((person) => ({
      person,
      line: lines.get(person.id),
    }));
  });

  readonly #home = computed(() => {
    const [tree, finder] = [this.store.tree(), this.files.finder()];
    return tree && finder ? findHomeCountry(tree, finder) : undefined;
  });

  protected readonly places = computed(() => {
    const finder = this.files.finder();
    return finder ? findFamilyPlaces(this.#members(), finder, this.#home()) : undefined;
  });
  protected readonly unplaced = computed(
    () => this.places()?.filter(({ point }) => !point).length ?? 0,
  );
  protected readonly hasMap = computed(() => this.places()?.some(({ point }) => point) ?? false);
  protected readonly journey = computed(() => {
    const person = this.store.selected();
    return person ? findJourney(this.places() ?? [], person.id) : [];
  });
  protected readonly viewKey = computed(
    () => `${this.store.centre()?.id}|${this.showsEveryone()}|${this.places() !== undefined}`,
  );

  protected readonly chosenKey = linkedSignal<string | undefined, string | undefined>({
    source: () => this.store.centre()?.id,
    computation: () => undefined,
  });
  protected readonly chosen = computed<FamilyPlace | undefined>(() =>
    this.places()?.find(({ key }) => key === this.chosenKey()),
  );
}
