import { LocationStrategy } from '@angular/common';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import { TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { PageTitle } from './page-title/page-title';
import { SiteLocation } from './site-location/site-location';
import { Translator } from './translator/translator';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideClientHydration(),
    provideAppInitializer(() => inject(Translator).start()),
    provideRouter(routes, withComponentInputBinding()),
    { provide: LocationStrategy, useClass: SiteLocation },
    { provide: TitleStrategy, useClass: PageTitle },
  ],
};
