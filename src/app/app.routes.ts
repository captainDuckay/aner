import { Route, Routes } from '@angular/router';
import { Home } from './home/home';
import { openExample } from './tree-import/open-example';

export const homeRoute: Route = {
  path: '',
  pathMatch: 'full',
  component: Home,
  title: 'Free family tree in your browser, without an account',
};

export const routes: Routes = [
  homeRoute,
  {
    path: 'start',
    loadComponent: () => import('./start-tree/start-tree').then(({ StartTree }) => StartTree),
    title: 'Start a tree',
  },
  { path: 'example', canActivate: [openExample], children: [] },
  {
    path: 'tree/:tree',
    loadChildren: () =>
      import('./workspace/workspace.routes').then(({ workspaceRoutes }) => workspaceRoutes),
  },
  { path: '**', redirectTo: '' },
];
