import { isDevMode } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { Agents } from './app/agents/agents';
import { App } from './app/app';
import { LaunchedFile } from './app/launched-file/launched-file';

// Set by the script in index.html, which first puts in the language of the visitor.
declare const pageIsReady: Promise<void> | string;

const showApp = () => document.documentElement.classList.remove('is-opening');

const keepForOffline = async () => {
  if (!isDevMode()) await navigator.serviceWorker?.register('offline.js');
};

Promise.resolve(pageIsReady)
  .then(() => bootstrapApplication(App, appConfig))
  .then(async (app) => {
    await app.whenStable();
    app.injector.get(LaunchedFile).start();
    app.injector.get(Agents).start();
  })
  .finally(showApp)
  .then(keepForOffline)
  .catch((error) => console.error(error));
