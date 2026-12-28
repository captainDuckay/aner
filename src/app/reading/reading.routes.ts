import { Routes } from '@angular/router';
import { countries } from '../archives/constants';
import { FreeArchives } from '../free-archives/free-archives';
import { GedcomViewer } from '../gedcom-viewer/gedcom-viewer';
import { MoveYourTree } from '../move-your-tree/move-your-tree';
import { MyheritageAlternative } from '../myheritage-alternative/myheritage-alternative';
import { NotFound } from '../not-found/not-found';

export const readingRoutes: Routes = [
  {
    path: 'gedcom-viewer',
    component: GedcomViewer,
    title: 'GEDCOM viewer: open a .ged file without uploading it',
    data: {
      description:
        'Open a GEDCOM file in your browser and see it as a tree, a fan and a timeline. Free, with no account, and the file never leaves your device.',
    },
  },
  {
    path: 'move-your-tree',
    component: MoveYourTree,
    title: 'Export your family tree from MyHeritage, Ancestry and others',
    data: {
      description:
        'How to get your family tree out of MyHeritage, Ancestry, Geni, Findmypast and FamilySearch as a GEDCOM file, what comes along, and what you must save yourself.',
    },
  },
  {
    path: 'free-archives',
    component: FreeArchives,
    title: 'Free genealogy archives, country by country',
    data: {
      description: `Where to find church books, censuses and civil records for free, in ${countries.length} countries, and how to begin when all you have is a name.`,
    },
  },
  {
    path: 'myheritage-alternative',
    component: MyheritageAlternative,
    title: 'A free alternative to MyHeritage, for the tree itself',
    data: {
      description:
        'Aner is a free, open source family tree with no account and no limit on people. See what it does instead of MyHeritage, and what it does not.',
    },
  },
  {
    path: '404',
    component: NotFound,
    title: 'This page does not exist',
    data: { isUnlisted: true },
  },
];
