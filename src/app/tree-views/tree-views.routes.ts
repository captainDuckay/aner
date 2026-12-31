import { Routes } from '@angular/router';
import { TreeChart } from '../tree-chart/tree-chart';
import { defaultView, startPersonAlias } from '../tree-route/constants';

export const treeViews: Routes = [
  { path: '', pathMatch: 'full', redirectTo: `${defaultView}/${startPersonAlias}` },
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
    loadComponent: () => import('../places-page/places-page').then(({ PlacesPage }) => PlacesPage),
    title: 'common.places',
  },
  {
    path: 'people/:id',
    loadComponent: () =>
      import('../people-table/people-table').then(({ PeopleTable }) => PeopleTable),
    title: 'common.people',
  },
  {
    path: 'book/:id',
    loadComponent: () => import('../family-book/family-book').then(({ FamilyBook }) => FamilyBook),
    data: { kind: 'ancestors' },
    title: 'familyBook.title',
  },
  {
    path: 'book/:id/descendants',
    loadComponent: () => import('../family-book/family-book').then(({ FamilyBook }) => FamilyBook),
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
    path: 'additions/:id',
    loadComponent: () =>
      import('../additions-page/additions-page').then(({ AdditionsPage }) => AdditionsPage),
    title: 'additions.title',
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
];
