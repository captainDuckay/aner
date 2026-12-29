import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BookPerson as BookPersonModel } from '../family-book/models';
import { Translate } from '../language/translate';
import { Photo } from '../photo/photo';
import { Photos } from '../photos/photos';
import { RichText } from '../rich-text/rich-text';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'section[app-book-person]',
  imports: [Photo, RichText, RouterLink, Translate],
  templateUrl: './book-person.html',
  styleUrl: './book-person.scss',
})
export class BookPerson {
  readonly entry = input.required<BookPersonModel>();
  readonly hasPhoto = input(true);
  readonly hasSources = input(true);

  readonly #photos = inject(Photos);
  readonly #store = inject(TreeStore);

  protected readonly portrait = computed(() =>
    this.hasPhoto() ? this.#photos.portraitOf(this.entry().person) : undefined,
  );
  protected readonly link = computed(() => this.#store.linkTo('person', this.entry().person));
}
