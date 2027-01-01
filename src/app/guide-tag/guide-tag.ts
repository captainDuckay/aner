import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { allTags, tagDetails } from '../guide/constants';
import { listTagged } from '../guide/functions';
import { Tag } from '../guide/types';
import { GuideEntry } from '../guide-entry/guide-entry';
import { Translate } from '../language/translate';
import { Reading } from '../reading/reading';
import { TagList } from '../tag-list/tag-list';

@Component({
  selector: 'app-guide-tag',
  imports: [GuideEntry, Reading, TagList, Translate],
  templateUrl: './guide-tag.html',
  styleUrl: './guide-tag.scss',
})
export class GuideTag {
  protected readonly tag: Tag = inject(ActivatedRoute).snapshot.data['tag'];
  protected readonly details = tagDetails[this.tag];
  protected readonly articles = listTagged(this.tag);
  protected readonly tags = allTags;
}
