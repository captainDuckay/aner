import { Component, inject } from '@angular/core';
import { Translate } from '../language/translate';
import { Notices } from '../notices/notices';

@Component({
  selector: 'app-notice-bar',
  imports: [Translate],
  templateUrl: './notice-bar.html',
  styleUrl: './notice-bar.scss',
})
export class NoticeBar {
  readonly #notices = inject(Notices);
  protected readonly notice = this.#notices.current;
  protected readonly progress = this.#notices.progress;
  protected readonly question = this.#notices.question;

  protected act(): void {
    const act = this.notice()?.act;
    this.#notices.close();
    act?.();
  }

  protected answer(): void {
    const act = this.question()?.act;
    this.dismiss();
    act?.();
  }

  protected dismiss(): void {
    this.#notices.withdraw();
  }
}
