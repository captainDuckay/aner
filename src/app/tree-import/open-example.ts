import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { TreeImport } from './tree-import';

export const openExample: CanActivateFn = async () => {
  const [treeImport, router] = [inject(TreeImport), inject(Router)];
  return router.parseUrl(await treeImport.openExample());
};
