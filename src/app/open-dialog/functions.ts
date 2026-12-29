import { inject } from '@angular/core';
import { Router } from '@angular/router';

export const closeDialogFirst = (): boolean => {
  if (inject(Router).currentNavigation()?.trigger !== 'popstate') return true;
  const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
  dialog?.close();
  return !dialog;
};
