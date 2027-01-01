import {
  AfterContentInit,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ArticleEnd } from '../article-end/article-end';
import { Crumbs } from '../crumbs/crumbs';
import { findSection, toAnchor } from '../guide/functions';
import { Article } from '../guide/models';
import { GuideMenu } from '../guide-menu/guide-menu';
import { FamilyLine } from '../kinship/types';
import { Logo } from '../logo/logo';
import { PageHeading } from '../page-contents/models';
import { PageContents } from '../page-contents/page-contents';
import { SiteFooter } from '../site-footer/site-footer';
import { SiteMenu } from '../site-menu/site-menu';
import { TagList } from '../tag-list/tag-list';

export type ReadingWidth = 'article' | 'wide';

@Component({
  selector: 'app-reading',
  imports: [ArticleEnd, Crumbs, GuideMenu, Logo, PageContents, SiteFooter, SiteMenu, TagList],
  templateUrl: './reading.html',
  styleUrl: './reading.scss',
  host: {
    '[attr.data-line]': 'line()',
    '[attr.data-width]': 'width()',
    '[class.is-in-guide]': 'isInGuide',
  },
})
export class Reading implements AfterContentInit {
  readonly heading = input.required<string>();
  readonly introduction = input.required<string>();
  readonly accent = input<FamilyLine>('ff');
  readonly width = input<ReadingWidth>('article');
  readonly hasContents = input(true);

  readonly #element = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly #data = inject(ActivatedRoute).snapshot.data;
  protected readonly article: Article | undefined = this.#data['article'];
  protected readonly isInGuide = this.#data['isInGuide'] === true;
  protected readonly isPartOfGuide = this.article !== undefined || this.#data['tag'] !== undefined;
  protected readonly line = computed(
    () => (this.article && findSection(this.article)?.line) ?? this.accent(),
  );
  protected readonly headings = signal<readonly PageHeading[]>([]);

  ngAfterContentInit(): void {
    const { article } = this;
    if (!article || !this.hasContents()) return;
    const headings = Array.from(this.#element.nativeElement.querySelectorAll('h2'));
    this.headings.set(
      headings.map((heading) => {
        const text = heading.textContent.trim();
        const named = heading.closest('[id]');
        if (!named) heading.id = toAnchor(text);
        return { text, address: `${article.path}/#${named?.id ?? heading.id}` };
      }),
    );
  }
}
