import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { MsrPrintIconComponent } from '@captains-chest/material-symbols-rounded-icons/print';
import { BookPerson } from '../book-person/book-person';
import { buildFamilyTree } from '../family-tree/functions';
import { FanDrawing } from '../fan-drawing/fan-drawing';
import { ancestorsOf } from '../kinship/functions';
import { currentLocale } from '../language/functions';
import { Translate } from '../language/translate';
import { findLivingIds, hideLiving } from '../living/functions';
import { NumberStepper } from '../number-stepper/number-stepper';
import { RichText } from '../rich-text/rich-text';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeStore } from '../tree-store/tree-store';
import { writeBook } from './functions';

const usualGenerations = 6;
const mostGenerations = 20;
const generationsOnCover = 5;

@Component({
  selector: 'app-family-book',
  imports: [BookPerson, FanDrawing, MsrPrintIconComponent, NumberStepper, RichText, Translate],
  templateUrl: './family-book.html',
  styleUrl: './family-book.scss',
})
export class FamilyBook {
  readonly #document = inject(TreeDocument);
  readonly #store = inject(TreeStore);

  protected readonly generationsOnCover = generationsOnCover;
  protected readonly hasSources = signal(true);
  protected readonly hasPhotos = signal(true);
  protected readonly hidesLiving = signal(false);

  readonly #hiddenIds = computed(() => {
    const tree = this.#store.tree();
    return tree && this.hidesLiving()
      ? findLivingIds(tree, new Date().getFullYear())
      : new Set<string>();
  });
  protected readonly tree = computed(() => {
    const [tree, records] = [this.#store.tree(), this.#document.records()];
    if (!tree || !this.hidesLiving()) return tree;
    return buildFamilyTree(hideLiving(records, tree, new Date()));
  });
  readonly #start = computed(() => this.tree()?.people.get(this.#store.focus()?.id ?? ''));
  protected readonly deepest = computed(() => {
    const [tree, start] = [this.tree(), this.#start()];
    const furthest = tree && start && ancestorsOf(tree, start).at(-1);
    return Math.min(furthest?.generation ?? 0, mostGenerations);
  });
  protected readonly generations = linkedSignal(() => Math.min(this.deepest(), usualGenerations));
  protected readonly book = computed(() => {
    const [tree, start] = [this.tree(), this.#start()];
    return tree && start
      ? writeBook(tree, start, this.generations(), this.#hiddenIds())
      : undefined;
  });
  protected readonly today = computed(() =>
    new Date().toLocaleDateString(currentLocale(), { dateStyle: 'long' }),
  );

  protected print(): void {
    window.print();
  }
}
