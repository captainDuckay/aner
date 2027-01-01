import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-value-slider',
  templateUrl: './value-slider.html',
  styleUrl: './value-slider.scss',
})
export class ValueSlider {
  readonly label = input.required<string>();
  readonly text = input.required<string>();
  readonly value = input.required<number>();
  readonly smallest = input(0);
  readonly largest = input(100);
  readonly step = input(1);
  readonly lowest = input.required<string>();
  readonly highest = input.required<string>();
  readonly slide = output<number>();
  readonly settle = output();

  #isHoldingKey = false;

  protected holdKey(): void {
    this.#isHoldingKey = true;
  }

  // Holding an arrow key down changes it many times, and counts as one change when it is let go.
  protected letGo(): void {
    this.#isHoldingKey = false;
    this.settle.emit();
  }

  protected settleAfterDrag(): void {
    if (!this.#isHoldingKey) this.settle.emit();
  }
}
