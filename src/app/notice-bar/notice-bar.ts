import { Component, inject } from '@angular/core';
import { Notices } from '../notices/notices';

@Component({
  selector: 'app-notice-bar',
  templateUrl: './notice-bar.html',
  styleUrl: './notice-bar.scss',
  host: { role: 'status' },
})
export class NoticeBar {
  readonly #notices = inject(Notices);
  protected readonly notice = this.#notices.current;

  protected act(): void {
    const act = this.notice()?.act;
    this.#notices.close();
    act?.();
  }
}
