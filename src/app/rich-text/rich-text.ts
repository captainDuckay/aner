import { Component, computed, input } from '@angular/core';
import { splitLinks } from './functions';

@Component({
  selector: 'app-rich-text',
  templateUrl: './rich-text.html',
  styleUrl: './rich-text.scss',
})
export class RichText {
  readonly text = input.required<string>();

  protected readonly parts = computed(() => splitLinks(this.text()));
}
