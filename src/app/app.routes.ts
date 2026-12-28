import { Routes } from '@angular/router';
import { Home } from './home/home';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: Home, title: 'Your family tree, kept by you' },
  {
    path: 'start',
    loadComponent: () => import('./start-tree/start-tree').then(({ StartTree }) => StartTree),
    title: 'Start a tree',
  },
  {
    path: 'tree/:tree',
    loadChildren: () =>
      import('./workspace/workspace.routes').then(({ workspaceRoutes }) => workspaceRoutes),
  },
  { path: '**', redirectTo: '' },
];
