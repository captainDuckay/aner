import { Component, inject, input } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Post } from '../blog/models';
import { FamilyLine } from '../kinship/types';
import { Logo } from '../logo/logo';
import { PostLine } from '../post-line/post-line';
import { SiteFooter } from '../site-footer/site-footer';
import { SiteMenu } from '../site-menu/site-menu';

export type ReadingWidth = 'article' | 'wide';

@Component({
  selector: 'app-reading',
  imports: [Logo, PostLine, SiteFooter, SiteMenu],
  templateUrl: './reading.html',
  styleUrl: './reading.scss',
  host: {
    '[attr.data-line]': 'post?.topic ?? accent()',
    '[attr.data-width]': 'width()',
  },
})
export class Reading {
  readonly heading = input.required<string>();
  readonly introduction = input.required<string>();
  readonly accent = input<FamilyLine>('ff');
  readonly width = input<ReadingWidth>('article');

  protected readonly post: Post | undefined = inject(ActivatedRoute).snapshot.data['post'];
}
