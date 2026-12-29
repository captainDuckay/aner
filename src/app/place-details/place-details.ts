import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrArrowBackIconComponent } from '@captains-chest/material-symbols-rounded-icons/arrow-back';
import { describeYears } from '../family-places/functions';
import { FamilyPlace } from '../family-places/models';
import { Translate } from '../language/translate';
import { momentsPerPage } from './constants';

@Component({
  selector: 'app-place-details',
  imports: [MsrArrowBackIconComponent, RouterLink, Translate],
  templateUrl: './place-details.html',
  styleUrl: './place-details.scss',
})
export class PlaceDetails {
  readonly place = input.required<FamilyPlace>();
  readonly back = output();

  protected readonly years = computed(() => describeYears(this.place()));
  protected readonly limit = linkedSignal({
    source: this.place,
    computation: () => momentsPerPage,
  });
  protected readonly moments = computed(() => {
    const { name, moments } = this.place();
    return moments.slice(0, this.limit()).map((moment) => ({
      ...moment,
      address: moment.event.place.startsWith(name) ? '' : moment.event.place,
    }));
  });
  protected readonly hiddenCount = computed(
    () => this.place().moments.length - this.moments().length,
  );

  protected showMore(): void {
    this.limit.update((limit) => limit + momentsPerPage);
  }
}
