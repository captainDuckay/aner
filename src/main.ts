import { isDevMode } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { LaunchedFile } from './app/launched-file/launched-file';

const showApp = () => document.documentElement.classList.remove('is-opening');

const keepForOffline = async () => {
  if (!isDevMode()) await navigator.serviceWorker?.register('offline.js');
};

bootstrapApplication(App, appConfig)
  .then(async (app) => {
    await app.whenStable();
    app.injector.get(LaunchedFile).start();
  })
  .finally(showApp)
  .then(keepForOffline)
  .catch((error) => console.error(error));
