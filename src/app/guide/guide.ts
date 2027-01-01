import { Component } from '@angular/core';
import { GuideSection } from '../guide-section/guide-section';
import { Translate } from '../language/translate';
import { Reading } from '../reading/reading';
import { TagList } from '../tag-list/tag-list';
import { allTags } from './constants';
import { sections } from './sections';

@Component({
  selector: 'app-guide',
  imports: [GuideSection, Reading, TagList, Translate],
  templateUrl: './guide.html',
  styleUrl: './guide.scss',
})
export class Guide {
  protected readonly sections = sections;
  protected readonly tags = allTags;
}
