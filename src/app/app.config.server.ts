import { LocationStrategy } from '@angular/common';
import { ApplicationConfig } from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import { TitleStrategy, provideRouter } from '@angular/router';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { homeRoute } from './app.routes';
import { serverRoutes } from './app.routes.server';
import { PageHead } from './prerender/page-head';
import { PrerenderLocation } from './prerender/prerender-location';
import { readingRoutes } from './reading/reading.routes';
import { TreeArchive } from './tree-archive/tree-archive';

export const serverConfig: ApplicationConfig = {
  providers: [
    provideClientHydration(),
    provideRouter([homeRoute, ...readingRoutes]),
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: LocationStrategy, useClass: PrerenderLocation },
    { provide: TitleStrategy, useClass: PageHead },
    { provide: TreeArchive, useValue: { savedTrees: () => undefined } },
  ],
};
