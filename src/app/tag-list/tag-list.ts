import { Component, computed, input } from '@angular/core';
import { tagDetails } from '../guide/constants';
import { listTagged, pathOfTag } from '../guide/functions';
import { Tag } from '../guide/types';
import { currentLocale, translate } from '../language/functions';

@Component({
  selector: 'nav[app-tag-list]',
  templateUrl: './tag-list.html',
  styleUrl: './tag-list.scss',
  host: { '[attr.aria-label]': 'label()' },
})
export class TagList {
  readonly tags = input.required<readonly Tag[]>();
  readonly current = input<Tag>();
  readonly isCounted = input(false);

  protected readonly label = computed(() => translate('guide.tags'));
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
