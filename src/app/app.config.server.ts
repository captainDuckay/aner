import { LocationStrategy, PlatformLocation } from '@angular/common';
import { ApplicationConfig, DOCUMENT, inject, provideAppInitializer } from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import { Routes, TitleStrategy, provideRouter } from '@angular/router';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { homeRoute } from './app.routes';
import { serverRoutes } from './app.routes.server';
import { languages } from './language/constants';
import { PageHead } from './prerender/page-head';
import { PrerenderLocation } from './prerender/prerender-location';
import { readingRoutes } from './reading/reading.routes';
import { Translator } from './translator/translator';
import { TreeArchive } from './tree-archive/tree-archive';

const pages: Routes = [homeRoute, ...readingRoutes];
const translatedPages: Routes = languages
  .filter((language) => language !== 'en')
  .map((language) => ({ path: language, children: pages }));

// Only the build sees these addresses. It puts what is there into the page they are a version of.
const startInLanguageOfAddress = (): Promise<void> => {
  const [, folder] = inject(PlatformLocation).pathname.split('/');
  inject(DOCUMENT).documentElement.lang = folder;
  return inject(Translator).start();
};

export const serverConfig: ApplicationConfig = {
  providers: [
    provideClientHydration(),
    provideAppInitializer(startInLanguageOfAddress),
    provideRouter([...pages, ...translatedPages]),
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: LocationStrategy, useClass: PrerenderLocation },
    { provide: TitleStrategy, useClass: PageHead },
    { provide: TreeArchive, useValue: { storedTrees: () => undefined } },
  ],
};
