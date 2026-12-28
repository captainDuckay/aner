import { isDevMode } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

const showApp = () => document.documentElement.classList.remove('is-opening');

const keepForOffline = async () => {
  if (!isDevMode()) await navigator.serviceWorker?.register('ngsw-worker.js');
};

bootstrapApplication(App, appConfig)
  .then((app) => app.whenStable())
  .finally(showApp)
  .then(keepForOffline)
  .catch((error) => console.error(error));
