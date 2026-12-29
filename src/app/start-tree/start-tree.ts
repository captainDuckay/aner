import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { MsrArrowBackIconComponent } from '@captains-chest/material-symbols-rounded-icons/arrow-back';
import { DateField } from '../date-field/date-field';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { emptyPerson } from '../tree-editing/constants';
import { addRelative, createTree } from '../tree-editing/functions';
import { describeTree } from '../tree-import/functions';
import { TreeImport } from '../tree-import/tree-import';

@Component({
  selector: 'app-start-tree',
  imports: [DateField, FormField, MsrArrowBackIconComponent, RouterLink, Translate],
  templateUrl: './start-tree.html',
  styleUrl: './start-tree.scss',
})
export class StartTree {
  readonly #import = inject(TreeImport);
  readonly #draft = signal({
    givenName: '',
    surname: '',
    birthDate: '',
    birthPlace: '',
    mother: '',
    father: '',
  });

  protected readonly fields = form(this.#draft);
  protected readonly isBlank = computed(() => {
    const { givenName, surname } = this.#draft();
    return !givenName.trim() && !surname.trim();
  });

  protected async start(event: Event): Promise<void> {
    event.preventDefault();
    if (this.isBlank()) return;
    const { mother, father, ...person } = this.#draft();
    const own = createTree(person, new Date());
    const parents = [
      { relation: 'father', sex: 'male', name: father },
      { relation: 'mother', sex: 'female', name: mother },
    ] as const;
    const records = parents.reduce((current, { relation, sex, name }) => {
      const words = name.trim().split(/\s+/);
      const surname = words.length > 1 ? (words.at(-1) ?? '') : '';
      const givenName = words.length > 1 ? words.slice(0, -1).join(' ') : words[0];
      return name.trim()
        ? addRelative(
            current,
            { personId: 'I1', relation, familyId: undefined },
            { ...emptyPerson, givenName, surname, sex },
          )
        : current;
    }, own);
    const family = person.surname.trim() || person.givenName.trim();
    await this.#import.start(translate('startTree.theFamily', { family }), describeTree(records));
  }
}
