import { Component, computed, input } from '@angular/core';
import { topicNames } from '../blog/constants';
import { Post } from '../blog/models';
import { currentLocale } from '../language/functions';
import { Translate } from '../language/translate';

@Component({
  selector: 'p[app-post-line]',
  imports: [Translate],
  templateUrl: './post-line.html',
  styleUrl: './post-line.scss',
  host: { '[attr.data-line]': 'post().topic' },
})
export class PostLine {
  readonly post = input.required<Post>();

  protected readonly topic = computed(() => topicNames[this.post().topic]);
  protected readonly date = computed(() =>
    new Date(this.post().published).toLocaleDateString(currentLocale(), {
      dateStyle: 'long',
      timeZone: 'UTC',
    }),
  );
}
