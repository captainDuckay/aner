import { Component, computed, input } from '@angular/core';
import { Translate } from '../language/translate';
import { GenerationProgress as GenerationProgressModel } from '../next-steps/models';

@Component({
  selector: 'li[app-generation-progress]',
  imports: [Translate],
  templateUrl: './generation-progress.html',
  styleUrl: './generation-progress.scss',
})
export class GenerationProgress {
  readonly progress = input.required<GenerationProgressModel>();

  protected readonly share = computed(
    () => (this.progress().known / this.progress().possible) * 100,
  );
}
