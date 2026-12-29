import { HashLocationStrategy } from '@angular/common';
import { Injectable } from '@angular/core';
import { frontPagePath } from '../language/functions';

@Injectable()
export class SiteLocation extends HashLocationStrategy {
  override prepareExternalUrl(internal: string): string {
    const isFrontPage = internal === '/';
    return isFrontPage ? frontPagePath() : super.prepareExternalUrl(internal);
  }
}
