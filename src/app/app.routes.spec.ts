import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject } from 'rxjs';
import type { Place } from './core/place';
import type { Trip } from './core/trip';
import { PlacesApi } from './data/places-api';
import { TripsApi } from './data/trips-api';
import { routes } from './app.routes';
import { TripsPage } from './pages/trips/trips-page';

describe('app routes', () => {
  it('loads the trips page at /trips', async () => {
    const route = routes.find((candidate) => candidate.path === 'trips');

    expect(route?.title).toBe('Trips · Hobo');
    expect(await route?.loadComponent?.()).toBe(TripsPage);
  });

  // B-021-T02: a save that fails after the page is left would tell nobody.
  it.each([
    { what: 'trip', answer: 'fails' },
    { what: 'trip', answer: 'is done' },
    { what: 'place', answer: 'fails' },
    { what: 'place', answer: 'is done' },
  ])('leaves the $what page only once a running save $answer', async ({ what, answer }) => {
    const path = `/${what}s`;
    const day = { date: '2026-12-02', stops: [] };
    const trip: Trip = {
      id: 'trip-1',
      name: 'Coast Loop',
      startDate: day.date,
      endDate: day.date,
      from: null,
      to: null,
      days: [day],
      variants: [{ id: 'variant-1', name: 'Plan 1', days: [day] }],
      activeVariantId: 'variant-1',
      createdAt: '2026-11-27T10:00:00.000Z',
      updatedAt: '2026-11-27T10:00:00.000Z',
    };
    const place: Place = {
      id: 'place-1',
      name: 'Mill',
      description: '',
      category: null,
      tags: [],
      images: [],
      notes: '',
      privateNotes: '',
      location: null,
      timeSpent: null,
      createdAt: '2026-11-27T10:00:00.000Z',
      updatedAt: '2026-11-27T10:00:00.000Z',
    };
    const saving = new Subject<Trip & Place>();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: TripsApi,
          useValue: {
            list: () => of([trip]),
            getSettings: () => of({ home: null }),
            update: () => saving,
          },
        },
        {
          provide: PlacesApi,
          useValue: {
            list: () => of([place]),
            get: () => of(place),
            imageCredits: () => of({}),
            update: () => saving,
          },
        },
      ],
    });
    const harness = await RouterTestingHarness.create(path);
    const router = TestBed.inject(Router);
    const page = harness.routeNativeElement!;
    const settle = async () => {
      // Not whenStable: it would wait for the navigation, which waits for the save.
      for (let turn = 0; turn < 3; turn++) await new Promise((resolve) => setTimeout(resolve, 0));
    };
    await settle();
    page.querySelector<HTMLElement>(`.edit-${what}`)!.click();
    await settle();
    page.querySelector<HTMLFormElement>(`#${what}-form`)!.requestSubmit();
    await settle();

    const left = router.navigateByUrl('/');
    await settle();
    expect(router.url).toBe(path);
    expect(page.textContent).toContain(`Saving the ${what} before leaving…`);
    if (answer === 'fails') saving.error(new HttpErrorResponse({ status: 0 }));
    else {
      saving.next({ ...trip, ...place });
      saving.complete();
    }
    await left;
    await settle();
    expect(router.url).toBe(answer === 'fails' ? path : '/');
    if (answer === 'fails') {
      expect(page.querySelector('[role="alert"]')?.textContent).toContain(
        `Could not save the ${what}.`,
      );
      expect(page.textContent).not.toContain(`Saving the ${what} before leaving…`);
      expect(page.querySelector(`#${what}-form`)).not.toBeNull();
    }
  });
});
