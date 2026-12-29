import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  signal,
  viewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrPersonIconComponent } from '@captains-chest/material-symbols-rounded-icons/person';
import { MsrPrintIconComponent } from '@captains-chest/material-symbols-rounded-icons/print';
import { ChapterSection } from '../chapter-section/chapter-section';
import { Translate } from '../language/translate';
import { LifeChapters } from '../life-chapters/life-chapters';
import { TreeStore } from '../tree-store/tree-store';
import { peekPx } from './constants';
import { findRest, followReading, measureStretches } from './functions';
import { Reading, Stretch } from './models';

const prefersStillness = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

@Component({
  selector: 'app-time-and-place',
  imports: [ChapterSection, MsrPersonIconComponent, MsrPrintIconComponent, RouterLink, Translate],
  templateUrl: './time-and-place.html',
  styleUrl: './time-and-place.scss',
  host: { '(scroll)': 'follow()', '(scrollend)': 'settle()' },
})
export class TimeAndPlace {
  readonly #store = inject(TreeStore);
  protected readonly lives = inject(LifeChapters);

  protected readonly person = this.#store.focus;
  protected readonly name = computed(() => this.person()?.givenName || this.person()?.name);
  protected readonly profileLink = computed(() => this.#store.linkTo('person', this.person()));
  protected readonly chapters = computed(() => {
    const person = this.person();
    return person && this.lives.of(person);
  });

  readonly #view = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly sections = viewChildren<ChapterSection, ElementRef<HTMLElement>>(
    ChapterSection,
    {
      read: ElementRef,
    },
  );
  readonly #reading = signal<Reading>({ settled: 0, current: 0 });
  #isScrolledByHand = false;

  protected readonly current = computed(() => this.#reading().current);

  constructor() {
    const noteHand = (): void => {
      this.#isScrolledByHand = true;
    };
    this.#view.addEventListener('wheel', noteHand, { passive: true });
    this.#view.addEventListener('touchmove', noteHand, { passive: true });
    afterRenderEffect(() => {
      if (this.sections().length > 0) this.follow();
    });
  }

  protected follow(): void {
    const stretches = this.#measure();
    this.#reading.update((reading) => followReading(reading, stretches, this.#view.scrollTop));
  }

  protected settle(): void {
    const isScrolledByHand = this.#isScrolledByHand;
    this.#isScrolledByHand = false;
    const rest = findRest(this.#reading(), this.#measure());
    if (rest === undefined || !isScrolledByHand || prefersStillness()) return;
    this.#view.scrollTo({ top: rest, behavior: 'smooth' });
  }

  protected print(): void {
    window.print();
  }

  #measure(): readonly Stretch[] {
    const chapters = this.sections().map(({ nativeElement }) => ({
      top: nativeElement.offsetTop,
      height: nativeElement.offsetHeight,
    }));
    return measureStretches(chapters, this.#view.clientHeight - peekPx);
  }
}
