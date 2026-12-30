import { Component, inject, resource } from '@angular/core';
import { MsrArrowBackIconComponent } from '@captains-chest/material-symbols-rounded-icons/arrow-back';
import { Translate } from '../language/translate';
import { PublishedFiles } from '../published-site/published-files';

@Component({
  selector: 'app-preview-bar',
  imports: [MsrArrowBackIconComponent, Translate],
  templateUrl: './preview-bar.html',
  styleUrl: './preview-bar.scss',
})
export class PreviewBar {
  readonly #files = inject(PublishedFiles);
  protected readonly page = resource({ loader: () => this.#files.findPublishPage() });

  // The page it came from is still open in the other tab. Some browsers show the preview in the same
  // one, and then the link leads back.
  protected goBack(event: Event): void {
    const publishPage: Window | null = window.opener;
    if (!publishPage || publishPage.closed) return;
    event.preventDefault();
    publishPage.focus();
    window.close();
  }
}
