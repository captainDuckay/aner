import { HashLocationStrategy } from '@angular/common';
import { Injectable } from '@angular/core';

@Injectable()
export class SiteLocation extends HashLocationStrategy {
  override prepareExternalUrl(internal: string): string {
    const isFrontPage = internal === '/';
    return isFrontPage ? './' : super.prepareExternalUrl(internal);
  }
}
