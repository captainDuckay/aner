import { InjectionToken } from '@angular/core';

// A published tree is shown with the same components as one that can be changed.
export const allowsEditing = new InjectionToken<boolean>('allowsEditing', {
  providedIn: 'root',
  factory: () => true,
});
