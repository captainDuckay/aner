import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ArticleEnd } from '../article-end/article-end';
import { Crumbs } from '../crumbs/crumbs';
import { EssayPart } from '../essay-part/essay-part';
import { Article } from '../guide/models';
import { Translate } from '../language/translate';
import { Logo } from '../logo/logo';
import { SiteFooter } from '../site-footer/site-footer';
import { SiteMenu } from '../site-menu/site-menu';
import { StoryArt } from '../story-art/story-art';
import { TagList } from '../tag-list/tag-list';
import { closing, opening, parts } from './constants';

@Component({
  selector: 'app-why-i-made-aner',
  imports: [
    ArticleEnd,
    Crumbs,
    EssayPart,
    Logo,
    SiteFooter,
    SiteMenu,
    StoryArt,
    TagList,
    Translate,
  ],
  templateUrl: './why-i-made-aner.html',
  styleUrl: './why-i-made-aner.scss',
})
export class WhyIMadeAner {
  protected readonly article: Article = inject(ActivatedRoute).snapshot.data['article'];
  protected readonly opening = opening;
  protected readonly parts = parts;
  protected readonly closing = closing;
}
