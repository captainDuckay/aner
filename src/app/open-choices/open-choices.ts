import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrExpandMoreIconComponent } from '@captains-chest/material-symbols-rounded-icons/expand-more';
import { Translate } from '../language/translate';
import { OpenFile } from '../open-file/open-file';
import { examples } from '../tree-import/constants';

@Component({
  selector: 'app-open-choices',
  imports: [MsrExpandMoreIconComponent, OpenFile, RouterLink, Translate],
  templateUrl: './open-choices.html',
  styleUrl: './open-choices.scss',
})
export class OpenChoices {
  protected readonly examples = Object.entries(examples).map(([name, { title, about }]) => ({
    name,
    title,
    about,
    link: `/example/${name}`,
  }));
}
