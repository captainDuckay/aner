import { Routes } from '@angular/router';
import { FanChart } from '../fan-chart/fan-chart';
import { LifelineChart } from '../lifeline-chart/lifeline-chart';
import { NextSteps } from '../next-steps-page/next-steps-page';
import { PeopleTable } from '../people-table/people-table';
import { PersonProfile } from '../person-profile/person-profile';
import { TreeChart } from '../tree-chart/tree-chart';
import { Welcome } from '../welcome/welcome';
import { Workspace } from './workspace';

export const workspaceRoutes: Routes = [
  {
    path: '',
    component: Workspace,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'ancestors/start' },
      { path: 'welcome', component: Welcome, title: 'Who is this tree about?' },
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
      { path: 'fan/:id', component: FanChart, title: 'Fan' },
      { path: 'timeline/:id', component: LifelineChart, title: 'Timeline' },
      { path: 'people/:id', component: PeopleTable, title: 'People' },
      { path: 'next/:id', component: NextSteps, title: 'Next steps' },
      { path: 'person/:id', component: PersonProfile, title: 'Life' },
    ],
  },
];
