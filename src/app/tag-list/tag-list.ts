import { Component, computed, input } from '@angular/core';
import { tagDetails } from '../guide/constants';
import { listTagged, pathOfTag } from '../guide/functions';
import { Tag } from '../guide/types';
import { currentLocale, translate } from '../language/functions';
import { Translate } from '../language/translate';

@Component({
  selector: 'div[app-tag-list]',
  imports: [Translate],
  templateUrl: './tag-list.html',
  styleUrl: './tag-list.scss',
  host: { '[class.is-small]': 'isSmall()' },
})
export class TagList {
  readonly tags = input.required<readonly Tag[]>();
  readonly current = input<Tag>();
  readonly isCounted = input(false);
  readonly isSmall = input(false);

  protected readonly entries = computed(() =>
    this.tags()
      .map((tag) => ({
        tag,
        address: `${pathOfTag(tag)}/`,
        name: translate(tagDetails[tag].name),
        count: listTagged(tag).length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, currentLocale())),
  );
}
