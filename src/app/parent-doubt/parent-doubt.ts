import { Component, computed, inject, input } from '@angular/core';
import { doubts } from '../family-tree/constants';
import { parentLinkOf } from '../family-tree/functions';
import { ParentLink, Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { RichText } from '../rich-text/rich-text';
import { TreeDocument } from '../tree-document/tree-document';
import { setParentLink } from '../tree-editing/functions';
import { doubtAnswers } from './constants';

@Component({
  selector: 'app-parent-doubt',
  imports: [RichText, Translate],
  templateUrl: './parent-doubt.html',
  styleUrl: './parent-doubt.scss',
})
export class ParentDoubt {
  readonly person = input.required<Person>();
  readonly familyId = input.required<string>();
  readonly isEditing = input(false);

  readonly #document = inject(TreeDocument);

  protected readonly answers = doubtAnswers;
  protected readonly link = computed(() => parentLinkOf(this.person(), this.familyId()));

  protected answer(value: string): void {
    this.#save({ doubt: doubts.find((doubt) => doubt === value) });
  }

  protected explain(note: string): void {
    this.#save({ note });
  }

  #save(changes: Partial<ParentLink>): void {
    const target = { familyId: this.familyId(), childId: this.person().id };
    this.#document.edit(translate('parentDoubt.saved'), (records) =>
      setParentLink(records, target, changes),
    );
  }
}
