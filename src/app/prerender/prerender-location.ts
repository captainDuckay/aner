import { PathLocationStrategy } from '@angular/common';
import { Injectable } from '@angular/core';

@Injectable()
export class PrerenderLocation extends PathLocationStrategy {
  override prepareExternalUrl(internal: string): string {
    return `#${internal}`;
  }

  override pushState(): void {}

  override replaceState(): void {}
}
