import { Routes } from '@angular/router';
import { TreeChart } from '../tree-chart/tree-chart';
import { Workspace } from './workspace';

export const workspaceRoutes: Routes = [
  {
    path: '',
    component: Workspace,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'ancestors/start' },
      {
        path: 'welcome',
        loadComponent: () => import('../welcome/welcome').then(({ Welcome }) => Welcome),
        title: 'Who is this tree about?',
      },
      { path: 'ancestors/:id', component: TreeChart, data: { kind: 'ancestors' }, title: 'Tree' },
      {
        path: 'hourglass/:id',
        component: TreeChart,
        data: { kind: 'hourglass' },
        title: 'Hourglass',
      },
      {
        path: 'descendants/:id',
        component: TreeChart,
        data: { kind: 'descendants' },
        title: 'Descendants',
      },
      {
        path: 'fan/:id',
        loadComponent: () => import('../fan-chart/fan-chart').then(({ FanChart }) => FanChart),
        title: 'Fan',
      },
      {
        path: 'timeline/:id',
        loadComponent: () =>
          import('../lifeline-chart/lifeline-chart').then(({ LifelineChart }) => LifelineChart),
        title: 'Timeline',
      },
      {
        path: 'people/:id',
        loadComponent: () =>
          import('../people-table/people-table').then(({ PeopleTable }) => PeopleTable),
        title: 'People',
      },
      {
        path: 'next/:id',
        loadComponent: () =>
          import('../next-steps-page/next-steps-page').then(({ NextSteps }) => NextSteps),
        title: 'Next steps',
      },
      {
        path: 'compare/:id',
        loadComponent: () =>
          import('../compare-page/compare-page').then(({ ComparePage }) => ComparePage),
        title: 'Compare',
      },
      {
        path: 'person/:id',
        loadComponent: () =>
          import('../person-profile/person-profile').then(({ PersonProfile }) => PersonProfile),
        title: 'Life',
      },
    ],
  },
];
