import { DOCUMENT } from '@angular/common';
import { ErrorHandler, Injectable, inject } from '@angular/core';
import { translate } from '../language/functions';
import { Notices } from '../notices/notices';
import { isFailedDownload } from './functions';

const noticeDurationMs = 30_000;

@Injectable()
export class FailedDownloads extends ErrorHandler {
  readonly #window = inject(DOCUMENT).defaultView;
  readonly #notices = inject(Notices);

  override handleError(error: unknown): void {
    super.handleError(error);
    if (!isFailedDownload(error)) return;
    // Browsers remember that a module failed, so only a new page asks for it again.
    this.#notices.show(
      translate('app.partDidNotLoad'),
      translate('app.loadAgain'),
      () => this.#window?.location.reload(),
      noticeDurationMs,
    );
  }
}
