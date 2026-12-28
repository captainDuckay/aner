import { inject } from '@angular/core';
import { CanActivateFn, RedirectCommand, Router } from '@angular/router';
import { TreeImport } from './tree-import';

export const openExample: CanActivateFn = async () => {
  const [treeImport, router] = [inject(TreeImport), inject(Router)];
  const address = await treeImport.openExample();
  return new RedirectCommand(router.parseUrl(address), { replaceUrl: true });
};
