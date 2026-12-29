import { Pipe, PipeTransform } from '@angular/core';
import { pagePath } from './functions';

@Pipe({ name: 'pagePath', pure: false })
export class PagePath implements PipeTransform {
  transform(page: string): string {
    return pagePath(page);
  }
}
