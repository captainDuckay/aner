import { Pipe, PipeTransform } from '@angular/core';
import { picturePath } from './functions';

@Pipe({ name: 'picturePath', pure: false })
export class PicturePath implements PipeTransform {
  transform(picture: string): string {
    return picturePath(picture);
  }
}
