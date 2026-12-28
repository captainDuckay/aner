import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Notices } from './notices/notices';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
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
