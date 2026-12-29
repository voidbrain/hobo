import { bootstrapApplication } from '@angular/platform-browser';
import { applyThemeChoice } from '@voidbrain/bricks/themes';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// Bricks' parts read their colours and spaces from this theme; light or dark follows the device, as Hobo's own tokens do.
applyThemeChoice(document.documentElement, { theme: 'hobo', mode: 'auto' });

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
