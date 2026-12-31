import { LocationStrategy } from '@angular/common';
import {
  ApplicationConfig,
  ErrorHandler,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  Routes,
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withRouterConfig,
} from '@angular/router';
import { allowsEditing } from '../editor/constants';
import { FailedDownloads } from '../failed-downloads/failed-downloads';
import { closeDialogFirst } from '../open-dialog/functions';
import { PhotoArchive } from '../photo-archive/photo-archive';
import { LastLook } from '../published-site/last-look';
import { PublishedPhotos } from '../published-site/published-photos';
import { PublishedTrees } from '../published-site/published-trees';
import { publishedTreeId } from '../published-site/constants';
import { PublishedTitle } from '../published-title/published-title';
import { PublishedTree } from '../published-tree/published-tree';
import { SiteLocation } from '../site-location/site-location';
import { Translator } from '../translator/translator';
import { TreeArchive } from '../tree-archive/tree-archive';
import { treeViews } from '../tree-views/tree-views.routes';

const routes: Routes = [
  {
    path: 'tree/:tree',
    component: PublishedTree,
    canActivateChild: [closeDialogFirst],
    children: treeViews,
  },
  { path: '**', redirectTo: `tree/${publishedTreeId}` },
];

export const viewerConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    LastLook,
    provideAppInitializer(() => inject(Translator).start()),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withRouterConfig({ canceledNavigationResolution: 'computed' }),
    ),
    { provide: allowsEditing, useValue: false },
    { provide: ErrorHandler, useClass: FailedDownloads },
    { provide: LocationStrategy, useClass: SiteLocation },
    { provide: PhotoArchive, useClass: PublishedPhotos },
    { provide: TitleStrategy, useClass: PublishedTitle },
    { provide: TreeArchive, useClass: PublishedTrees },
  ],
};
