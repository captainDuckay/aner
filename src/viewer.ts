import { bootstrapApplication } from '@angular/platform-browser';
import { Viewer } from './app/viewer/viewer';
import { viewerConfig } from './app/viewer/viewer.config';

bootstrapApplication(Viewer, viewerConfig)
  .finally(() => document.documentElement.classList.remove('is-opening'))
  .catch((error) => console.error(error));
