import { Component, computed, input } from '@angular/core';
import { FamilyTree, Person } from '../family-tree/models';
import { drawFan } from '../fan-layout/functions';
import { FanSegment } from '../fan-segment/fan-segment';

@Component({
  selector: 'svg[app-fan-drawing]',
  imports: [FanSegment],
  templateUrl: './fan-drawing.html',
  styleUrl: './fan-drawing.scss',
  host: { 'aria-hidden': 'true', '[attr.viewBox]': 'viewBox()' },
})
export class FanDrawing {
  readonly tree = input.required<FamilyTree>();
  readonly person = input.required<Person>();
  readonly generations = input(4);

  protected readonly fan = computed(() => drawFan(this.tree(), this.person(), this.generations()));
  protected readonly viewBox = computed(() => {
    const { left, top, width, height } = this.fan().bounds;
    return `${left} ${top} ${width} ${height}`;
  });
}
