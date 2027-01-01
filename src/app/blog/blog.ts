import { Component } from '@angular/core';
import { BlogEntry } from '../blog-entry/blog-entry';
import { Translate } from '../language/translate';
import { Reading } from '../reading/reading';
import { posts } from './posts';

@Component({
  selector: 'app-blog',
  imports: [BlogEntry, Reading, Translate],
  templateUrl: './blog.html',
  styleUrl: './blog.scss',
})
export class Blog {
  protected readonly posts = posts;
}
