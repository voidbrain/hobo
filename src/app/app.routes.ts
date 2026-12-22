import { Routes } from '@angular/router';
import type { PlacesPage } from './pages/places/places-page';
import type { TripsPage } from './pages/trips/trips-page';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home/home').then((m) => m.Home), title: 'Hobo' },
  {
    path: 'places',
    loadComponent: () => import('./pages/places/places-page').then((m) => m.PlacesPage),
    title: 'Places · Hobo',
    canDeactivate: [(page: PlacesPage) => page.canLeave()],
  },
  {
    path: 'trips',
    loadComponent: () => import('./pages/trips/trips-page').then((m) => m.TripsPage),
    title: 'Trips · Hobo',
    canDeactivate: [(page: TripsPage) => page.canLeave()],
  },
  { path: '**', redirectTo: '' },
];
