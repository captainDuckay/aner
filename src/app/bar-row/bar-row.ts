import { Component, input } from '@angular/core';

@Component({
  selector: 'li[app-bar-row]',
  templateUrl: './bar-row.html',
  styleUrl: './bar-row.scss',
})
export class BarRow {
  readonly label = input.required<string>();
  readonly share = input.required<number>();
  readonly value = input.required<string>();
}
