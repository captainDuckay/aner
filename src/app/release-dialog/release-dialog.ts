import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  model,
  output,
} from '@angular/core';
import { Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';

@Component({
  selector: 'dialog[app-release-dialog]',
  imports: [Translate],
  templateUrl: './release-dialog.html',
  styleUrls: ['../editor-dialog/editor-dialog.scss', './release-dialog.scss'],
  host: { 'aria-labelledby': 'release-title', '(close)': 'person.set(undefined)' },
})
export class ReleaseDialog {
  readonly person = model<Person>();
  readonly confirm = output<Person>();

  protected readonly question = computed(() =>
    translate('publishPage.showWho', { person: this.person()?.name ?? '' }),
  );

  constructor() {
    const dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      if (!this.person()) dialog.close();
      else if (!dialog.open) dialog.showModal();
    });
  }

  protected release(person: Person): void {
    this.confirm.emit(person);
    this.person.set(undefined);
  }
}
