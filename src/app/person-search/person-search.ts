import { Combobox, ComboboxPopup, ComboboxWidget } from '@angular/aria/combobox';
import { Listbox, Option } from '@angular/aria/listbox';
import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { MsrSearchIconComponent } from '@captains-chest/material-symbols-rounded-icons/search';
import { Translate } from '../language/translate';
import { normaliseForSearch } from '../text/functions';
import { TreeStore } from '../tree-store/tree-store';
import { findOtherName } from './functions';

const maxResults = 10;

@Component({
  selector: 'app-person-search',
  imports: [
    Combobox,
    ComboboxPopup,
    ComboboxWidget,
    Listbox,
    MsrSearchIconComponent,
    Option,
    Translate,
  ],
  templateUrl: './person-search.html',
  styleUrl: './person-search.scss',
  host: {
    '(document:keydown)': 'onShortcut($event)',
    '(focusout)': 'closeWhenLeaving($event)',
  },
})
export class PersonSearch {
  protected readonly store = inject(TreeStore);
  protected readonly query = signal('');
  protected readonly isOpen = signal(false);
  protected readonly chosenIds = signal<string[]>([]);
  protected readonly results = computed(() => {
    const words = normaliseForSearch(this.query()).split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    return [...(this.store.tree()?.people.values() ?? [])]
      .filter(({ searchText }) => words.every((word) => searchText.includes(word)))
      .sort(
        (a, b) =>
          Number(b.searchText.startsWith(words[0])) - Number(a.searchText.startsWith(words[0])),
      )
      .slice(0, maxResults)
      .map((person) => ({
        person,
        otherName: findOtherName(person, words),
        relation: this.store.relationOf()(person),
      }));
  });

  readonly #host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly input = viewChild.required<ElementRef<HTMLInputElement>>('input');

  protected choose(ids: string[]): void {
    const person = this.store.tree()?.people.get(ids[0]);
    if (!person) return;
    this.store.select(person);
    this.chosenIds.set([]);
    this.isOpen.set(false);
    this.query.set('');
    this.input().nativeElement.blur();
  }

  protected closeWhenLeaving({ relatedTarget }: FocusEvent): void {
    if (!this.#host.contains(relatedTarget as Node | null)) this.isOpen.set(false);
  }

  protected onShortcut(event: KeyboardEvent): void {
    const isTyping = event.target instanceof HTMLInputElement;
    const isShortcut =
      (event.key === '/' && !isTyping) || (event.key === 'k' && (event.metaKey || event.ctrlKey));
    if (!isShortcut) return;
    event.preventDefault();
    this.input().nativeElement.focus();
  }
}
