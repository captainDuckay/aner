import { Route, Routes } from '@angular/router';
import { Home } from './home/home';
import { openExample } from './tree-import/open-example';

export const homeRoute: Route = {
  path: '',
  pathMatch: 'full',
  component: Home,
  title: 'app.freeFamilyTreeInYour',
};

export const routes: Routes = [
  homeRoute,
  {
    path: 'start',
    loadComponent: () => import('./start-tree/start-tree').then(({ StartTree }) => StartTree),
    title: 'app.startTree',
  },
  { path: 'example', canActivate: [openExample], children: [] },
  { path: 'example/:name', canActivate: [openExample], children: [] },
  {
    path: 'tree/:tree',
    loadChildren: () =>
      import('./workspace/workspace.routes').then(({ workspaceRoutes }) => workspaceRoutes),
  },
  { path: '**', redirectTo: '' },
];
