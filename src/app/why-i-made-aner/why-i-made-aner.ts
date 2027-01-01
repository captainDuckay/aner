import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Post } from '../blog/models';
import { EssayPart } from '../essay-part/essay-part';
import { Translate } from '../language/translate';
import { Logo } from '../logo/logo';
import { PostLine } from '../post-line/post-line';
import { SiteFooter } from '../site-footer/site-footer';
import { SiteMenu } from '../site-menu/site-menu';
import { StoryArt } from '../story-art/story-art';
import { closing, opening, parts } from './constants';

@Component({
  selector: 'app-why-i-made-aner',
  imports: [EssayPart, Logo, PostLine, SiteFooter, SiteMenu, StoryArt, Translate],
  templateUrl: './why-i-made-aner.html',
  styleUrl: './why-i-made-aner.scss',
})
export class WhyIMadeAner {
  protected readonly post: Post = inject(ActivatedRoute).snapshot.data['post'];
  protected readonly opening = opening;
  protected readonly parts = parts;
  protected readonly closing = closing;
}
