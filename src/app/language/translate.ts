import { Pipe, PipeTransform } from '@angular/core';
import { translate } from './functions';

@Pipe({ name: 'translate', pure: false })
export class Translate implements PipeTransform {
  readonly transform = translate;
}
