import { NgComponentOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { eventIcons } from './constants';

@Component({
  selector: 'app-event-marker',
  imports: [NgComponentOutlet],
  templateUrl: './event-marker.html',
  styleUrl: './event-marker.scss',
  host: { 'aria-hidden': 'true', '[class.has-icon]': '!!icon()', '[class.is-quiet]': 'isQuiet()' },
})
export class EventMarker {
  readonly tag = input.required<string>();
  readonly isQuiet = input(false);

  protected readonly icon = computed(() => eventIcons[this.tag()]);
}
