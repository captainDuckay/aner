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

// In a build, finish-site.ts strips this bundle from reading pages and wires translated HTML.
// In the dev server it still runs, so skip bootstrapping and fetch the chosen language instead.
const showDevReadingPage = async () => {
  const language = document.documentElement.lang;
  const { pathname } = location;
  const basePath = pathname.replace(/^\/[a-z]{2}(?=\/)/, '');
  const wanted = language === 'en' ? basePath : `/${language}${basePath}`;
  if (wanted !== pathname) {
    const response = await fetch(wanted);
    if (response.ok) {
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      document.title = page.title;
      document.body.replaceChildren(...page.body.childNodes);
    }
  }
  showApp();
};

if (isDevMode() && location.pathname !== '/') {
  void showDevReadingPage();
} else {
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
}
