import { Component, computed, input } from '@angular/core';
import { BarRow } from '../bar-row/bar-row';
import { Translate } from '../language/translate';
import { YearSpan } from '../life-chapters/models';
import { yearOfWork } from '../place-history/constants';
import { PlaceFacts as PlaceFactsModel } from '../place-history/models';
import { countPeople, countWork, tellPlace } from './functions';
import { Resident } from './models';

@Component({
  selector: 'app-place-facts',
  imports: [BarRow, Translate],
  templateUrl: './place-facts.html',
  styleUrl: './place-facts.scss',
})
export class PlaceFacts {
  readonly facts = input.required<PlaceFactsModel>();
  readonly placeName = input.required<string>();
  readonly span = input.required<YearSpan>();
  readonly resident = input.required<Resident>();

  protected readonly yearOfWork = yearOfWork;
  protected readonly sentences = computed(() =>
    tellPlace(this.facts(), this.placeName(), this.span(), this.resident()),
  );
  protected readonly people = computed(() => countPeople(this.facts(), this.span()));
  protected readonly work = computed(() => countWork(this.facts(), this.span()));
}
