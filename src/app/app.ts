import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Notices } from './notices/notices';
import { Settings } from './settings/settings';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Settings],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  readonly #notices = inject(Notices);
  protected readonly notice = this.#notices.current;

  protected act(): void {
    const act = this.notice()?.act;
    this.#notices.close();
    act?.();
  }
}
