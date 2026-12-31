import { Component, computed, input, signal } from '@angular/core';
import { MsrChevronRightIconComponent } from '@captains-chest/material-symbols-rounded-icons/chevron-right';
import { CopyDrop } from '../copy-drop/copy-drop';
import { Translate } from '../language/translate';
import { Reference } from '../source-copies/models';
import { UnkeptPage } from '../unkept-page/unkept-page';

const pagesAtATime = 20;

@Component({
  selector: 'details[app-unkept-pages]',
  imports: [CopyDrop, MsrChevronRightIconComponent, Translate, UnkeptPage],
  templateUrl: './unkept-pages.html',
  styleUrl: './unkept-pages.scss',
  host: { '(toggle)': "isOpen.set($event.newState === 'open')" },
})
export class UnkeptPages {
  readonly references = input.required<readonly Reference[]>();

  protected readonly isOpen = signal(false);
  readonly #limit = signal(pagesAtATime);
  protected readonly shown = computed(() => this.references().slice(0, this.#limit()));
  protected readonly hiddenCount = computed(() => this.references().length - this.shown().length);

  protected showMore(): void {
    this.#limit.update((limit) => limit + pagesAtATime);
  }
}
