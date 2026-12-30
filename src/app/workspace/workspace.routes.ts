import { Routes } from '@angular/router';
import { closeDialogFirst } from '../open-dialog/functions';
import { treeViews } from '../tree-views/tree-views.routes';
import { Workspace } from './workspace';

export const workspaceRoutes: Routes = [
  {
    path: '',
    component: Workspace,
    canActivateChild: [closeDialogFirst],
    canDeactivate: [closeDialogFirst],
    children: [
      ...treeViews,
      {
        path: 'welcome',
        loadComponent: () => import('../welcome/welcome').then(({ Welcome }) => Welcome),
        title: 'common.whoIsThisTreeAbout',
      },
      {
        path: 'next/:id',
        loadComponent: () =>
          import('../next-steps-page/next-steps-page').then(({ NextSteps }) => NextSteps),
        title: 'common.nextSteps',
      },
      {
        path: 'compare/:id',
        loadComponent: () =>
          import('../compare-page/compare-page').then(({ ComparePage }) => ComparePage),
        title: 'workspace.compare',
      },
      {
        path: 'publish/:id',
        loadComponent: () =>
          import('../publish-page/publish-page').then(({ PublishPage }) => PublishPage),
        title: 'publishPage.title',
      },
    ],
  },
];
