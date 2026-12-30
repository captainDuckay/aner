import { Component } from '@angular/core';
import { Translate } from '../language/translate';
import { MainNav } from '../main-nav/main-nav';
import { PersonSearch } from '../person-search/person-search';
import { PublishedMenu } from '../published-menu/published-menu';

@Component({
  selector: 'header[app-published-header]',
  imports: [MainNav, PersonSearch, PublishedMenu, Translate],
  templateUrl: './published-header.html',
  styleUrl: '../tree-header/tree-header.scss',
})
export class PublishedHeader {}
