import { Component, input, model } from '@angular/core';
import { MsrArrowBackIconComponent } from '@captains-chest/material-symbols-rounded-icons/arrow-back';
import { MsrArrowForwardIconComponent } from '@captains-chest/material-symbols-rounded-icons/arrow-forward';
import { Translate } from '../language/translate';

@Component({
  selector: 'app-page-turner',
  imports: [MsrArrowBackIconComponent, MsrArrowForwardIconComponent, Translate],
  templateUrl: './page-turner.html',
  styleUrl: './page-turner.scss',
})
export class PageTurner {
  readonly pageCount = input.required<number>();
  readonly page = model.required<number>();

  turnTo(page: number): void {
    if (!Number.isFinite(page)) return;
    this.page.set(Math.min(Math.max(Math.round(page), 1), this.pageCount()));
  }
}
