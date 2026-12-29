import { LocationStrategy } from '@angular/common';
import { ApplicationConfig, inject, provideAppInitializer } from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import { Routes, TitleStrategy, provideRouter } from '@angular/router';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { homeRoute } from './app.routes';
import { serverRoutes } from './app.routes.server';
import { languagePaths, languages } from './language/constants';
import { PageHead } from './prerender/page-head';
import { PrerenderLocation } from './prerender/prerender-location';
import { readingRoutes } from './reading/reading.routes';
import { Translator } from './translator/translator';
import { TreeArchive } from './tree-archive/tree-archive';

const pages: Routes = [homeRoute, ...readingRoutes];
const translatedPages: Routes = languages
  .filter((language) => languagePaths[language])
  .map((language) => ({ path: language, children: pages }));

export const serverConfig: ApplicationConfig = {
  providers: [
    provideClientHydration(),
    provideAppInitializer(() => inject(Translator).start()),
    provideRouter([...pages, ...translatedPages]),
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: LocationStrategy, useClass: PrerenderLocation },
    { provide: TitleStrategy, useClass: PageHead },
    { provide: TreeArchive, useValue: { savedTrees: () => undefined } },
  ],
};
