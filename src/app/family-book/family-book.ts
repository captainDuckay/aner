import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MsrPrintIconComponent } from '@captains-chest/material-symbols-rounded-icons/print';
import { BookPerson } from '../book-person/book-person';
import { Editor } from '../editor/editor';
import { buildFamilyTree, partnersOf } from '../family-tree/functions';
import { Person } from '../family-tree/models';
import { FanDrawing } from '../fan-drawing/fan-drawing';
import { ancestorsOf } from '../kinship/functions';
import { currentLocale, joinInWords, translate } from '../language/functions';
import { Translate } from '../language/translate';
import { NumberStepper } from '../number-stepper/number-stepper';
import { leaveOutPrivate } from '../publishing/functions';
import { RelativePicker } from '../relative-picker/relative-picker';
import { RichText } from '../rich-text/rich-text';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeStore } from '../tree-store/tree-store';
import { descendantsOf, writeAncestorsBook, writeDescendantsBook } from './functions';
import { BookKind } from './types';

const usualGenerations: Readonly<Record<BookKind, number>> = { ancestors: 6, descendants: 4 };
const mostGenerations = 20;
const mostPeople = 3000;
const generationsOnCover = 5;

@Component({
  selector: 'app-family-book',
  imports: [
    BookPerson,
    FanDrawing,
    MsrPrintIconComponent,
    NumberStepper,
    RelativePicker,
    RichText,
    RouterLink,
    Translate,
  ],
  templateUrl: './family-book.html',
  styleUrl: './family-book.scss',
})
export class FamilyBook {
  protected readonly editor = inject(Editor);
  readonly #document = inject(TreeDocument);
  readonly #router = inject(Router);
  readonly #store = inject(TreeStore);

  readonly kind = input.required<BookKind>();

  protected readonly generationsOnCover = generationsOnCover;
  protected readonly hasSources = signal(true);
  protected readonly hasPhotos = signal(true);
  protected readonly hidesPrivate = signal(false);

  readonly #isOfAncestors = computed(() => this.kind() === 'ancestors');
  readonly #withoutPrivate = computed(() => {
    const [tree, records] = [this.#store.tree(), this.#document.records()];
    return tree && this.hidesPrivate() ? leaveOutPrivate(records, tree, new Date()) : undefined;
  });
  readonly #hiddenIds = computed(
    () => new Set(this.#withoutPrivate()?.privatePeople.map(({ person }) => person.id)),
  );
  protected readonly tree = computed(() => {
    const hidden = this.#withoutPrivate();
    return hidden ? buildFamilyTree(hidden.records) : this.#store.tree();
  });
  readonly #start = computed(() => this.tree()?.people.get(this.#store.centre()?.id ?? ''));
  protected readonly deepest = computed(() => {
    const [tree, start] = [this.tree(), this.#start()];
    if (!tree || !start) return 0;
    const members = this.#isOfAncestors() ? ancestorsOf(tree, start) : descendantsOf(tree, start);
    const deepest = members.at(-1)?.generation ?? 0;
    const firstLeftOut = members[mostPeople]?.generation ?? deepest + 1;
    return Math.min(deepest, mostGenerations, Math.max(firstLeftOut - 1, 1));
  });
  protected readonly generations = linkedSignal(() =>
    Math.min(this.deepest(), usualGenerations[this.kind()]),
  );
  protected readonly book = computed(() => {
    const [tree, start] = [this.tree(), this.#start()];
    if (!tree || !start) return undefined;
    const write = this.#isOfAncestors() ? writeAncestorsBook : writeDescendantsBook;
    return write(tree, start, this.generations(), this.#hiddenIds());
  });
  protected readonly title = computed(() => {
    const [tree, start] = [this.tree(), this.#start()];
    if (!tree || !start) return '';
    if (this.#hiddenIds().has(start.id)) return translate('familyBook.title');
    if (this.#isOfAncestors()) return translate('familyBook.ancestorsOf', { person: start.name });
    const partners = partnersOf(tree, start);
    const founders = partners.length === 1 ? [start, ...partners] : [start];
    return translate('familyBook.descendantsOf', {
      person: joinInWords(founders.map(({ name }) => name)),
    });
  });
  protected readonly kinds = computed(() =>
    (['ancestors', 'descendants'] as const).map((kind) => ({
      kind,
      label: translate(`common.${kind}`),
      link: this.#linkTo(kind, this.#store.centre()),
    })),
  );
  // A book of descendants is empty when it begins with the youngest in the family.
  protected readonly isChoosing = linkedSignal(
    () => this.kind() === 'descendants' && this.deepest() === 0,
  );
  protected readonly candidates = computed(() => {
    const [tree, start] = [this.#store.tree(), this.#store.startPerson()];
    if (!tree || !start) return [];
    const [self, ...ancestors] = ancestorsOf(tree, start).map(({ person }) => person);
    const nearest = this.#isOfAncestors() ? [self, ...ancestors] : ancestors.slice(2);
    return [...new Set([...nearest, ...tree.people.values()])];
  });
  protected readonly today = computed(() =>
    new Date().toLocaleDateString(currentLocale(), { dateStyle: 'long' }),
  );

  protected begin(person: Person): void {
    this.isChoosing.set(false);
    void this.#router.navigate(this.#linkTo(this.kind(), person));
  }

  #linkTo(kind: BookKind, person: Person | undefined): string[] {
    return [...this.#store.linkTo('book', person), ...(kind === 'descendants' ? [kind] : [])];
  }

  protected print(): void {
    window.print();
  }
}
