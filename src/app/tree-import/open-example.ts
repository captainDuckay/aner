import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { examples } from './constants';
import { TreeImport } from './tree-import';
import { ExampleName } from './types';

export const isExampleName = (name: string): name is ExampleName => name in examples;

export const openExample: CanActivateFn = async ({ params }) => {
  const [treeImport, router] = [inject(TreeImport), inject(Router)];
  const name = String(params['name'] ?? 'linden');
  return router.parseUrl(isExampleName(name) ? await treeImport.openExample(name) : '/');
};
