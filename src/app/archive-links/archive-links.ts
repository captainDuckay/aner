import { Component, computed, input } from '@angular/core';
import { MsrOpenInNewIconComponent } from '@captains-chest/material-symbols-rounded-icons/open-in-new';
import { worldwideArchives } from '../archives/constants';
import { Country } from '../archives/models';
import { currentLanguage } from '../language/functions';
import { Translate } from '../language/translate';

@Component({
  selector: 'app-archive-links',
  imports: [MsrOpenInNewIconComponent, Translate],
  templateUrl: './archive-links.html',
  styleUrl: './archive-links.scss',
  host: { '[class.is-compact]': 'isCompact()' },
})
export class ArchiveLinks {
  readonly country = input<Country>();
  readonly hasWorldwide = input(false);
  readonly isCompact = input(false);

  protected readonly archives = computed(() =>
    [...(this.country()?.archives ?? []), ...(this.hasWorldwide() ? worldwideArchives : [])].map(
      (archive) => ({ ...archive, ...archive.inLanguage?.[currentLanguage()] }),
    ),
  );
}
