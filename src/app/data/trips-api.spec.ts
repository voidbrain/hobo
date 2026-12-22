import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { HoboSettings, Trip } from '../core/trip';
import { TripsApi } from './trips-api';

// Invented trip and home only.
const trip: Trip = {
  id: 't-1',
  name: 'Coast Loop',
  startDate: '2026-09-01',
  endDate: '2026-09-02',
  from: { name: 'Harbour Base', location: { lat: -33.86, lng: 151.21 }, placeId: null },
  to: { name: 'Harbour Base', location: { lat: -33.86, lng: 151.21 }, placeId: null },
  days: [
    { date: '2026-09-01', stops: ['p-1'] },
    { date: '2026-09-02', stops: [] },
  ],
  variants: [
    {
      id: 'v-1',
      name: 'Plan 1',
      days: [
        { date: '2026-09-01', stops: ['p-1'] },
        { date: '2026-09-02', stops: [] },
      ],
    },
  ],
  activeVariantId: 'v-1',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

/** The version of `trip` the caller read: the server refuses the write when the trip is newer (B-020). */
const IF_MATCH = '"2026-01-01T00:00:00.000Z"';

describe('TripsApi', () => {
  let api: TripsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(TripsApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('reaches trips and home settings through the local server', () => {
    const seen: unknown[] = [];
    const settings: HoboSettings = { home: trip.from };

    api.getSettings().subscribe((v) => seen.push(v));
    http.expectOne({ method: 'GET', url: '/api/settings' }).flush(settings);

    api.updateSettings(settings).subscribe((v) => seen.push(v));
    const patchSettings = http.expectOne({ method: 'PATCH', url: '/api/settings' });
    expect(patchSettings.request.body).toEqual(settings);
    patchSettings.flush(settings);

    api.list().subscribe((v) => seen.push(v));
    http.expectOne({ method: 'GET', url: '/api/trips' }).flush([trip]);

    api.get('t 1').subscribe((v) => seen.push(v));
    http.expectOne({ method: 'GET', url: '/api/trips/t%201' }).flush(trip);

    api
      .create({ name: 'Coast Loop', startDate: '2026-09-01', endDate: '2026-09-02' })
      .subscribe((v) => seen.push(v));
    http.expectOne({ method: 'POST', url: '/api/trips' }).flush(trip);

    api
      .update('t-1', { name: 'Coast Loop Extended' }, trip.updatedAt)
      .subscribe((v) => seen.push(v));
    const update = http.expectOne({ method: 'PATCH', url: '/api/trips/t-1' });
    expect(update.request.headers.get('if-match')).toBe(IF_MATCH);
    update.flush({ ...trip, name: 'Coast Loop Extended' });

    api.remove('t-1').subscribe(() => seen.push('removed'));
    http
      .expectOne({ method: 'DELETE', url: '/api/trips/t-1' })
      .flush(null, { status: 204, statusText: 'No Content' });

    expect(seen).toEqual([
      settings,
      settings,
      [trip],
      trip,
      trip,
      { ...trip, name: 'Coast Loop Extended' },
      'removed',
    ]);
  });

  it('duplicates, renames, activates and removes variants through the local server', () => {
    const seen: unknown[] = [];

    api.duplicateVariant('t 1', 'v-1', trip.updatedAt, 'Rainy day').subscribe((v) => seen.push(v));
    const dup = http.expectOne({ method: 'POST', url: '/api/trips/t%201/variants' });
    expect(dup.request.body).toEqual({ from: 'v-1', name: 'Rainy day' });
    expect(dup.request.headers.get('if-match')).toBe(IF_MATCH);
    dup.flush(trip);

    api.duplicateVariant('t-1', 'v-1', trip.updatedAt).subscribe((v) => seen.push(v));
    const dupDefault = http.expectOne({ method: 'POST', url: '/api/trips/t-1/variants' });
    expect(dupDefault.request.body).toEqual({ from: 'v-1' });
    dupDefault.flush(trip);

    api.renameVariant('t-1', 'v 2', 'Sunny').subscribe((v) => seen.push(v));
    const rename = http.expectOne({ method: 'PATCH', url: '/api/trips/t-1/variants/v%202' });
    expect(rename.request.body).toEqual({ name: 'Sunny' });
    rename.flush(trip);

    api.setActiveVariant('t-1', 'v-2', trip.updatedAt).subscribe((v) => seen.push(v));
    const activate = http.expectOne({ method: 'PATCH', url: '/api/trips/t-1/variants/v-2' });
    expect(activate.request.body).toEqual({ active: true });
    expect(activate.request.headers.get('if-match')).toBe(IF_MATCH);
    activate.flush(trip);

    api.removeVariant('t-1', 'v-2').subscribe((v) => seen.push(v));
    http.expectOne({ method: 'DELETE', url: '/api/trips/t-1/variants/v-2' }).flush(trip);

    expect(seen).toEqual([trip, trip, trip, trip, trip]);
  });
});
