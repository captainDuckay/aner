import { Routes } from '@angular/router';
import { closeDialogFirst } from '../open-dialog/functions';
import { TreeChart } from '../tree-chart/tree-chart';
import { defaultView, startPersonAlias } from '../tree-route/constants';
import { Workspace } from './workspace';

export const workspaceRoutes: Routes = [
  {
    path: '',
    component: Workspace,
    canActivateChild: [closeDialogFirst],
    canDeactivate: [closeDialogFirst],
    children: [
      { path: '', pathMatch: 'full', redirectTo: `${defaultView}/${startPersonAlias}` },
      {
        path: 'welcome',
        loadComponent: () => import('../welcome/welcome').then(({ Welcome }) => Welcome),
        title: 'common.whoIsThisTreeAbout',
      },
      {
        path: 'ancestors/:id',
        component: TreeChart,
        data: { kind: 'ancestors' },
        title: 'common.tree',
      },
      {
        path: 'hourglass/:id',
        component: TreeChart,
        data: { kind: 'hourglass' },
        title: 'workspace.hourglass',
      },
      {
        path: 'descendants/:id',
        component: TreeChart,
        data: { kind: 'descendants' },
        title: 'common.descendants',
      },
      {
        path: 'fan/:id',
        loadComponent: () => import('../fan-chart/fan-chart').then(({ FanChart }) => FanChart),
        title: 'common.fan',
      },
      {
        path: 'timeline/:id',
        loadComponent: () =>
          import('../lifeline-chart/lifeline-chart').then(({ LifelineChart }) => LifelineChart),
        title: 'common.timeline',
      },
      {
        path: 'places/:id',
        loadComponent: () =>
          import('../places-page/places-page').then(({ PlacesPage }) => PlacesPage),
        title: 'common.places',
      },
      {
        path: 'people/:id',
        loadComponent: () =>
          import('../people-table/people-table').then(({ PeopleTable }) => PeopleTable),
        title: 'common.people',
      },
      {
        path: 'next/:id',
        loadComponent: () =>
          import('../next-steps-page/next-steps-page').then(({ NextSteps }) => NextSteps),
        title: 'common.nextSteps',
      },
      {
        path: 'book/:id',
        loadComponent: () =>
          import('../family-book/family-book').then(({ FamilyBook }) => FamilyBook),
        data: { kind: 'ancestors' },
        title: 'familyBook.title',
      },
      {
        path: 'book/:id/descendants',
        loadComponent: () =>
          import('../family-book/family-book').then(({ FamilyBook }) => FamilyBook),
        data: { kind: 'descendants' },
        title: 'familyBook.title',
      },
      {
        path: 'sources/:id',
        loadComponent: () =>
          import('../sources-page/sources-page').then(({ SourcesPage }) => SourcesPage),
        title: 'common.sources',
      },
      {
        path: 'numbers/:id',
        loadComponent: () =>
          import('../family-numbers-page/family-numbers-page').then(
            ({ FamilyNumbersPage }) => FamilyNumbersPage,
          ),
        title: 'familyNumbers.title',
      },
      {
        path: 'compare/:id',
        loadComponent: () =>
          import('../compare-page/compare-page').then(({ ComparePage }) => ComparePage),
        title: 'workspace.compare',
      },
      {
        path: 'times/:id',
        loadComponent: () =>
          import('../time-and-place/time-and-place').then(({ TimeAndPlace }) => TimeAndPlace),
        title: 'timeAndPlace.title',
      },
      {
        path: 'person/:id',
        loadComponent: () =>
          import('../person-profile/person-profile').then(({ PersonProfile }) => PersonProfile),
        title: 'common.life',
      },
    ],
  },
];
