import { Component, computed, input } from '@angular/core';
import { GenerationProgress as GenerationProgressModel } from '../next-steps/models';

@Component({
  selector: 'li[app-generation-progress]',
  templateUrl: './generation-progress.html',
  styleUrl: './generation-progress.scss',
})
export class GenerationProgress {
  readonly progress = input.required<GenerationProgressModel>();

  protected readonly share = computed(
    () => (this.progress().known / this.progress().possible) * 100,
  );
}
