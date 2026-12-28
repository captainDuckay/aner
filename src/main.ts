import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

const showApp = () => document.documentElement.classList.remove('is-opening');

bootstrapApplication(App, appConfig)
  .then((app) => app.whenStable())
  .catch((error) => console.error(error))
  .finally(showApp);
