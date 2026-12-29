import { ElementRef, afterRenderEffect, inject } from '@angular/core';

export const keepInView = (
  isSelected: () => boolean,
  block: ScrollLogicalPosition = 'nearest',
): void => {
  const { nativeElement } = inject<ElementRef<HTMLElement>>(ElementRef);
  afterRenderEffect(() => {
    if (isSelected()) nativeElement.scrollIntoView({ block });
  });
};
