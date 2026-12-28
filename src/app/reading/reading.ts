import { Component, input } from '@angular/core';
import { SiteFooter } from '../site-footer/site-footer';

@Component({
  selector: 'app-reading',
  imports: [SiteFooter],
  templateUrl: './reading.html',
  styleUrl: './reading.scss',
})
export class Reading {
  readonly heading = input.required<string>();
  readonly introduction = input.required<string>();
}
