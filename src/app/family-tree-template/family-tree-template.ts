import { Component, computed } from '@angular/core';
import { currentLanguage } from '../language/functions';
import { PagePath } from '../language/page-path';
import { PicturePath } from '../language/picture-path';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { Screenshot } from '../screenshot/screenshot';
import { templates } from './constants';

@Component({
  selector: 'app-family-tree-template',
  imports: [PagePath, Phrase, PicturePath, Reading, Screenshot, Translate],
  templateUrl: './family-tree-template.html',
  styleUrl: './family-tree-template.scss',
})
export class FamilyTreeTemplate {
  protected readonly templates = computed(() =>
    templates.map(({ files, ...template }) => ({
      ...template,
      file: `templates/${files[currentLanguage()]}`,
    })),
  );
  protected readonly hasLetter = computed(() => currentLanguage() === 'en');
}
