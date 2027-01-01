import { Component, input } from '@angular/core';
import { Post } from '../blog/models';
import { Translate } from '../language/translate';
import { PostLine } from '../post-line/post-line';

@Component({
  selector: 'li[app-blog-entry]',
  imports: [PostLine, Translate],
  templateUrl: './blog-entry.html',
  styleUrl: './blog-entry.scss',
  host: { '[attr.data-line]': 'post().topic' },
})
export class BlogEntry {
  readonly post = input.required<Post>();
}
