import { Directive, booleanAttribute, computed, input } from '@angular/core';
import { picturePath } from '../language/functions';

@Directive({
  selector: 'img[appScreenshot]',
  host: {
    width: '1200',
    height: '750',
    sizes: '(max-width: 760px) calc(100vw - 40px), 720px',
    '[attr.loading]': "isFirst() ? null : 'lazy'",
    '[attr.fetchpriority]': "isFirst() ? 'high' : null",
    '[attr.srcset]': 'sources()',
    '[attr.src]': 'large()',
  },
})
export class Screenshot {
  readonly appScreenshot = input.required<string>();
  readonly isFirst = input(false, { transform: booleanAttribute });

  protected readonly large = computed(() => picturePath(`${this.appScreenshot()}.webp`));
  protected readonly sources = computed(
    () => `${picturePath(`${this.appScreenshot()}-small.webp`)} 900w, ${this.large()} 1500w`,
  );
}
