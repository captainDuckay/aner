import { Component } from '@angular/core';
import { readingPages, sourceUrl } from './constants';

@Component({
  selector: 'footer[app-site-footer]',
  templateUrl: './site-footer.html',
  styleUrl: './site-footer.scss',
})
export class SiteFooter {
  protected readonly pages = readingPages;
  protected readonly sourceUrl = sourceUrl;
}
