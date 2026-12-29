import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { MsrChevronRightIconComponent } from '@captains-chest/material-symbols-rounded-icons/chevron-right';
import { MsrEditIconComponent } from '@captains-chest/material-symbols-rounded-icons/edit';
import { Editor } from '../editor/editor';
import { keepInView } from '../keep-in-view/functions';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { PersonLink } from '../person-link/person-link';
import { RichText } from '../rich-text/rich-text';
import { FamilySource } from '../sources/models';

const peoplePerPage = 30;

@Component({
  selector: 'li[app-source-entry]',
  imports: [MsrChevronRightIconComponent, MsrEditIconComponent, PersonLink, RichText, Translate],
  templateUrl: './source-entry.html',
  styleUrl: './source-entry.scss',
})
export class SourceEntry {
  readonly source = input.required<FamilySource>();
  readonly isWanted = input(false);

  protected readonly editor = inject(Editor);
  protected readonly isOpen = linkedSignal(this.isWanted);
  protected readonly limit = linkedSignal({
    source: this.isOpen,
    computation: () => peoplePerPage,
  });

  protected readonly origin = computed(() =>
    [this.source().author, this.source().publisher].filter(Boolean).join(', '),
  );
  protected readonly extent = computed(() => {
    const { isUsed, factCount, uses } = this.source();
    if (!isUsed) return translate('sourceEntry.notUsed');
    return translate('sourceEntry.factsAbout', {
      facts: translate('counts.facts', { count: factCount }),
      people: translate('counts.people', { count: uses.length }),
    });
  });
  protected readonly uses = computed(() => this.source().uses.slice(0, this.limit()));
  protected readonly hiddenCount = computed(() => this.source().uses.length - this.uses().length);

  constructor() {
    keepInView(this.isWanted, 'start');
  }

  protected showMore(): void {
    this.limit.update((limit) => limit + peoplePerPage);
  }
}
