import { LocationStrategy } from '@angular/common';
import {
  ApplicationConfig,
  ErrorHandler,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import {
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withRouterConfig,
} from '@angular/router';
import { routes } from './app.routes';
import { FailedDownloads } from './failed-downloads/failed-downloads';
import { PageTitle } from './page-title/page-title';
import { SiteLocation } from './site-location/site-location';
import { Translator } from './translator/translator';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideClientHydration(),
    provideAppInitializer(() => inject(Translator).start()),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withRouterConfig({ canceledNavigationResolution: 'computed' }),
    ),
    { provide: ErrorHandler, useClass: FailedDownloads },
    { provide: LocationStrategy, useClass: SiteLocation },
    { provide: TitleStrategy, useClass: PageTitle },
  ],
};
