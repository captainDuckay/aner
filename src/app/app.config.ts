import { LocationStrategy } from '@angular/common';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import { TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { PageTitle } from './page-title/page-title';
import { SiteLocation } from './site-location/site-location';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideClientHydration(),
    provideRouter(routes, withComponentInputBinding()),
    { provide: LocationStrategy, useClass: SiteLocation },
    { provide: TitleStrategy, useClass: PageTitle },
  ],
};
