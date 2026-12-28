import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of, Subject, throwError } from 'rxjs';
import { PlacesApi } from '../../data/places-api';
import { TripsApi } from '../../data/trips-api';
import { MapsApi, MapsApiError } from '../../maps/maps-api';
import type { MapPoint, RouteResult } from '../../maps/map-provider';
import { MapView } from '../../maps/map-view';
import type { Place } from '../../core/place';
import type { HoboSettings, Trip, TripEndpoint } from '../../core/trip';
import { TripsPage } from './trips-page';

const home: TripEndpoint = {
  name: 'Harbour Base',
  location: { lat: 45.4, lng: 12.3 },
  placeId: null,
};

const harbour: Place = {
  id: 'place-harbour',
  name: 'Harbour',
  description: '',
  images: [],
  category: 'Coast',
  tags: ['water'],
  notes: '',
  privateNotes: '',
  location: { lat: 45.5, lng: 12.4 },
  timeSpent: null,
  createdAt: '2026-11-27T10:00:00.000Z',
  updatedAt: '2026-11-27T10:00:00.000Z',
};

const ridge: Place = {
  ...harbour,
  id: 'place-ridge',
  name: 'Ridge View',
  category: 'Outdoors',
  tags: ['water', 'viewpoint'],
  location: null,
};

const savedTrip: Trip = {
  id: 'trip-1',
  name: 'Coast Loop',
  startDate: '2026-12-02',
  endDate: '2026-12-03',
  from: home,
  to: home,
  days: [
    { date: '2026-12-02', stops: ['place-ridge'] },
    { date: '2026-12-03', stops: [] },
  ],
  variants: [
    {
      id: 'variant-1',
      name: 'Plan 1',
      days: [
        { date: '2026-12-02', stops: ['place-ridge'] },
        { date: '2026-12-03', stops: [] },
      ],
    },
  ],
  activeVariantId: 'variant-1',
  createdAt: '2026-11-27T10:00:00.000Z',
  updatedAt: '2026-11-27T10:00:00.000Z',
};

const tripWithStops: Trip = {
  ...savedTrip,
  days: [
    { date: '2026-12-02', stops: [harbour.id, ridge.id] },
    { date: '2026-12-03', stops: [] },
  ],
};

const setInput = (root: HTMLElement, id: string, value: string) => {
  const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};

const setSelect = (root: HTMLElement, id: string, value: string) => {
  const select = root.querySelector<HTMLSelectElement>(`#${id}`)!;
  select.value = value;
  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change', { bubbles: true }));
};

const submit = (root: HTMLElement) =>
  root
    .querySelector<HTMLFormElement>('#trip-form')!
    .dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));

const nextTurn = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('TripsPage', () => {
  const tripsApi = {
    list: vi.fn(() => of([] as Trip[])),
    get: vi.fn(() => of(savedTrip)),
    getSettings: vi.fn(() => of({ home } as HoboSettings)),
    create: vi.fn(() => of(savedTrip)),
    update: vi.fn(() => of(savedTrip)),
    setActiveVariant: vi.fn(() => of(savedTrip)),
    duplicateVariant: vi.fn(() => of(savedTrip)),
  };
  const placesApi = {
    list: vi.fn(() => of([harbour, ridge])),
    create: vi.fn(() => of(ridge)),
  };

  const mapsApi = { route: vi.fn(), matrix: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    mapsApi.route.mockImplementation(() =>
      of({ distanceMetres: 12_500, travelMinutes: 75 } as RouteResult),
    );
    tripsApi.list.mockReturnValue(of([]));
    tripsApi.getSettings.mockReturnValue(of({ home }));
    placesApi.list.mockReturnValue(of([harbour, ridge]));
    TestBed.configureTestingModule({
      imports: [TripsPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: TripsApi, useValue: tripsApi },
        { provide: PlacesApi, useValue: placesApi },
        { provide: MapsApi, useValue: mapsApi },
      ],
    });
  });

  describe('exports the saved trip (F-008-T08)', () => {
    let files: { name: string; blob: Blob }[];
    let blobs: Blob[];
    beforeEach(() => {
      files = [];
      blobs = [];
      vi.stubGlobal(
        'URL',
        Object.assign(URL, {
          createObjectURL: (blob: Blob) => `blob:test/${blobs.push(blob) - 1}`,
          revokeObjectURL: () => {},
        }),
      );
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement,
      ) {
        files.push({ name: this.download, blob: blobs[Number(this.href.split('/').at(-1))]! });
      });
    });
    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    const noted = { ...harbour, notes: 'Ring twice', privateNotes: 'Blue pot' };
    async function open(trip: Trip) {
      placesApi.list.mockReturnValue(of([noted, ridge]));
      tripsApi.list.mockReturnValue(of([trip]));
      tripsApi.get.mockReturnValue(of(trip));
      const fixture = TestBed.createComponent(TripsPage);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      const press = async (selector: string) => {
        root.querySelector<HTMLElement>(selector)!.click();
        await fixture.whenStable();
      };
      await press('.edit-trip');
      return { root, press, said: () => root.querySelector('#export-status')?.textContent?.trim() };
    }

    it('downloads GPX and KML without home or notes, and says what is left out', async () => {
      const { press, said } = await open(tripWithStops);
      await press('#export-gpx');
      expect(files[0]!.name).toBe('Coast Loop.gpx');
      const gpx = await files[0]!.blob.text();
      expect(gpx).toContain('<wpt lat="45.5" lon="12.4">');
      expect(gpx).not.toMatch(/Harbour Base|45\.4"|Ring twice|Blue pot/);
      expect(said()).toBe(
        'Coast Loop.gpx was downloaded, with 1 point. Left out: home. Without a location, so not in the file: 1 stop.',
      );
      await press('#export-kml');
      expect(files[1]!.name).toBe('Coast Loop.kml');
      expect(await files[1]!.blob.text()).toContain('<kml ');
    });

    it('includes home and place notes only when chosen, never private notes', async () => {
      const { press, said } = await open(tripWithStops);
      await press('#export-home');
      await press('#export-notes');
      await press('#export-gpx');
      const gpx = await files[0]!.blob.text();
      expect(gpx).toContain('<name>Harbour Base</name>');
      expect(gpx).toContain('<desc>Ring twice</desc>');
      expect(gpx).not.toContain('Blue pot');
      expect(said()).toBe(
        'Coast Loop.gpx was downloaded, with 3 points. Home is in the file, with its exact point. Without a location, so not in the file: 1 stop.',
      );
    });

    it('forgets the choice of home when another trip is opened', async () => {
      const { root, press } = await open(tripWithStops);
      await press('#export-home');
      const cancel = [...root.querySelectorAll<HTMLElement>('.form-actions button')].find(
        (b) => b.textContent?.trim() === 'Cancel',
      )!;
      cancel.id = 'cancel-trip';
      await press('#cancel-trip');
      await press('.edit-trip');
      expect(root.querySelector<HTMLInputElement>('#export-home')!.checked).toBe(false);
    });

    it('makes no file without a point, and offers no home when the trip has none', async () => {
      const { root, press, said } = await open({ ...savedTrip, from: null, to: null });
      expect(root.querySelector('#export-home')).toBeNull();
      await press('#export-gpx');
      expect(files).toEqual([]);
      expect(said()).toBe('No file was made: this trip has no place with a location to export.');
    });

    it('leaves out a home that was chosen after this page was opened, and offers it then', async () => {
      tripsApi.getSettings.mockReturnValue(of({ home: null }));
      const { root, press, said } = await open(tripWithStops);
      expect(root.querySelector('#export-home')).toBeNull();
      tripsApi.getSettings.mockReturnValue(of({ home }));
      await press('#export-gpx');
      expect(await files[0]!.blob.text()).not.toContain('Harbour Base');
      expect(said()).toContain('Left out: home.');
      expect(root.querySelector<HTMLInputElement>('#export-home')!.checked).toBe(false);
    });

    it('does not take the tick for one home as a yes for another', async () => {
      const other = { name: 'Harbour', location: harbour.location, placeId: harbour.id };
      const { press, said } = await open(tripWithStops);
      await press('#export-home');
      tripsApi.getSettings.mockReturnValue(of({ home: other }));
      await press('#export-gpx');
      expect(await files[0]!.blob.text()).not.toContain('<name>Harbour</name>');
      expect(said()).toContain('Left out: home.');
    });

    it('makes no file when home cannot be read again', async () => {
      const { press, said } = await open(tripWithStops);
      tripsApi.getSettings.mockReturnValue(throwError(() => new Error('offline')));
      await press('#export-gpx');
      expect(files).toEqual([]);
      expect(said()).toBe(
        'No file was made: Hobo could not read the trip, home and places again. Try again.',
      );
    });

    it('exports the trip as another tab saved it, and keeps what is not saved here (F-008-T11)', async () => {
      const { root, press, said } = await open({ ...savedTrip, from: null, to: null });
      expect(root.querySelector('#export-home')).toBeNull();
      setInput(root, 'trip-name', 'Not saved yet');
      tripsApi.get.mockReturnValue(of({ ...tripWithStops, name: 'North Loop' }));
      await press('#export-gpx');
      expect(tripsApi.get).toHaveBeenCalledWith(savedTrip.id);
      expect(files[0]!.name).toBe('North Loop.gpx');
      expect(await files[0]!.blob.text()).toContain('<name>Harbour</name>');
      expect(said()).toContain('North Loop.gpx was downloaded, with 1 point. Left out: home.');
      expect(root.querySelector<HTMLInputElement>('#export-home')!.checked).toBe(false);
      expect(root.querySelector<HTMLInputElement>('#trip-name')!.value).toBe('Not saved yet');
    });

    it('says when the trip was changed elsewhere after it was opened here (F-008-T12)', async () => {
      const { press, said } = await open(tripWithStops);
      await press('#export-gpx');
      expect(said()).not.toContain('elsewhere');
      const updatedAt = '2026-11-28T09:00:00.000Z';
      tripsApi.get.mockReturnValue(of({ ...tripWithStops, updatedAt }));
      await press('#export-gpx');
      expect(files).toHaveLength(2);
      expect(said()).toMatch(
        / The trip was changed elsewhere: this is the trip as saved now, not as you see it here\.$/,
      );
      tripsApi.get.mockReturnValue(of({ ...savedTrip, from: null, to: null, updatedAt }));
      await press('#export-gpx');
      expect(said()).toBe(
        'No file was made: this trip has no place with a location to export. The trip was changed elsewhere: this is the trip as saved now, not as you see it here.',
      );
    });

    it('compares with the trip the form shows, not with a list that came later (F-008-T12)', async () => {
      const { root, press, said } = await open(tripWithStops);
      const newer = {
        ...tripWithStops,
        name: 'Coast Loop North',
        updatedAt: '2026-11-28T09:00:00.000Z',
      };
      tripsApi.update.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 412 })));
      submit(root);
      await nextTurn();
      await press('#export-title');
      // Cancel reads the list again; Edit opens the trip before that answer comes.
      const late = new Subject<Trip[]>();
      tripsApi.list.mockReturnValueOnce(late);
      const cancel = [...root.querySelectorAll<HTMLElement>('.form-actions button')].find(
        (b) => b.textContent?.trim() === 'Cancel',
      )!;
      cancel.id = 'cancel-trip';
      await press('#cancel-trip');
      await press('.edit-trip');
      late.next([newer]);
      late.complete();
      await nextTurn();
      expect(root.querySelector<HTMLInputElement>('#trip-name')!.value).toBe('Coast Loop');

      tripsApi.get.mockReturnValue(of(newer));
      await press('#export-gpx');
      expect(files[0]!.name).toBe('Coast Loop North.gpx');
      expect(said()).toContain('The trip was changed elsewhere');
    });

    it('forgets the tick for home once its box is gone, also when home comes back (F-008-T11)', async () => {
      const { root, press, said } = await open(tripWithStops);
      await press('#export-home');
      await press('#export-gpx');
      expect(await files[0]!.blob.text()).toContain('Harbour Base');
      tripsApi.get.mockReturnValue(of({ ...tripWithStops, from: null, to: null }));
      await press('#export-gpx');
      expect(root.querySelector('#export-home')).toBeNull();
      tripsApi.get.mockReturnValue(of(tripWithStops));
      await press('#export-gpx');
      expect(await files[2]!.blob.text()).not.toMatch(/Harbour Base|45\.4"/);
      expect(said()).toContain('Left out: home.');
      expect(root.querySelector<HTMLInputElement>('#export-home')!.checked).toBe(false);
    });

    it('clears the tick for home when a plan without home takes its box away (F-008-T11)', async () => {
      tripsApi.getSettings.mockReturnValue(
        of({ home: { name: 'Harbour', location: harbour.location, placeId: harbour.id } }),
      );
      const second = { ...savedTrip.variants[0]!, id: 'variant-2', name: 'Plan 2' };
      const first = { ...savedTrip.variants[0]!, days: tripWithStops.days };
      const trip = { ...tripWithStops, from: null, to: null, variants: [first, second] };
      const { root, press } = await open(trip);
      await press('#export-home');
      tripsApi.setActiveVariant.mockReturnValueOnce(
        of({ ...trip, days: second.days, activeVariantId: second.id }),
      );
      await press('#variant-tab-variant-2');
      expect(root.querySelector('#export-home')).toBeNull();
      tripsApi.setActiveVariant.mockReturnValueOnce(of(trip));
      await press('#variant-tab-variant-1');
      expect(root.querySelector<HTMLInputElement>('#export-home')!.checked).toBe(false);
    });

    it('says that the trip is gone when another tab deleted it (F-008-T11)', async () => {
      const { press, said } = await open(tripWithStops);
      tripsApi.get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await press('#export-gpx');
      expect(files).toEqual([]);
      expect(said()).toBe('No file was made: this trip has been deleted.');
    });

    it('says so when the plan changes while the file is made (F-008-T11)', async () => {
      const second = { ...savedTrip.variants[0]!, id: 'variant-2', name: 'Plan 2' };
      const trip = { ...tripWithStops, variants: [...savedTrip.variants, second] };
      const { press, said } = await open(trip);
      const settings = new Subject<HoboSettings>();
      tripsApi.getSettings.mockReturnValue(settings);
      await press('#export-gpx');
      expect(said()).toBe('Making the file…');
      tripsApi.setActiveVariant.mockReturnValueOnce(of({ ...trip, activeVariantId: second.id }));
      await press('#variant-tab-variant-2');
      settings.next({ home });
      settings.complete();
      await nextTurn();
      await press('#export-title');
      expect(files).toEqual([]);
      expect(said()).toBe(
        'No file was made: the trip changed while the file was being made. Try again.',
      );
    });

    it('keeps the message element in the page, and clears an old message after a tick', async () => {
      const { root, press, said } = await open(tripWithStops);
      const status = root.querySelector('#export-status');
      expect(status?.getAttribute('role')).toBe('status');
      expect(said()).toBe('');
      await press('#export-gpx');
      expect(said()).not.toBe('');
      await press('#export-notes');
      expect(said()).toBe('');
      expect(root.querySelector('#export-status')).toBe(status);
    });

    it('is not offered for a trip that is not saved yet', async () => {
      const fixture = TestBed.createComponent(TripsPage);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      root.querySelector<HTMLElement>('.page-header button')!.click();
      await fixture.whenStable();
      expect(root.querySelector('#trip-form')).not.toBeNull();
      expect(root.querySelector('#export-gpx')).toBeNull();
    });
  });

  describe('refuses to save over a newer trip (B-020)', () => {
    const newer: Trip = {
      ...tripWithStops,
      name: 'Coast Loop North',
      updatedAt: '2026-11-27T11:00:00.000Z',
    };
    const changed = () => throwError(() => new HttpErrorResponse({ status: 412 }));
    const alert = (root: HTMLElement) => root.querySelector('[role="alert"]')?.textContent?.trim();
    const REFUSED =
      'Nothing was saved: this trip was changed somewhere else after you opened it. What you typed is still here. ' +
      'To see the newer trip, cancel and edit it again; note first what you want to keep.';
    async function open() {
      tripsApi.list.mockReturnValue(of([savedTrip]));
      const fixture = TestBed.createComponent(TripsPage);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      const press = async (selector: string) => {
        root.querySelector<HTMLElement>(selector)!.click();
        await nextTurn();
        await fixture.whenStable();
      };
      await press('.edit-trip');
      return { fixture, root, press };
    }

    it('keeps what was typed, says why, and opens the newer trip after Cancel', async () => {
      const { fixture, root, press } = await open();
      tripsApi.update.mockReturnValueOnce(changed());
      setInput(root, 'trip-name', 'My new name');
      submit(root);
      await nextTurn();
      await fixture.whenStable();
      expect(alert(root)).toBe(REFUSED);
      expect(root.querySelector<HTMLInputElement>('#trip-name')!.value).toBe('My new name');

      tripsApi.list.mockReturnValue(of([newer]));
      const cancel = [...root.querySelectorAll<HTMLElement>('.form-actions button')].find(
        (b) => b.textContent?.trim() === 'Cancel',
      )!;
      cancel.id = 'cancel-trip';
      await press('#cancel-trip');
      await press('.edit-trip');
      expect(root.querySelector<HTMLInputElement>('#trip-name')!.value).toBe('Coast Loop North');
      expect(root.querySelectorAll('.trip-stop')).toHaveLength(2);
      submit(root);
      await nextTurn();
      expect(tripsApi.update).toHaveBeenLastCalledWith(
        newer.id,
        expect.objectContaining({ name: 'Coast Loop North', days: newer.days }),
        newer.updatedAt,
      );
    });

    it('does not copy a plan of a newer trip into the open form', async () => {
      const { root, press } = await open();
      tripsApi.duplicateVariant.mockReturnValueOnce(changed());
      await press('#copy-variant');
      expect(alert(root)).toBe(REFUSED);
      expect(root.querySelectorAll('.trip-stop')).toHaveLength(1);
    });
  });

  describe('keeps an answer to the form that asked for it (B-021)', () => {
    const twoPlans: Trip = {
      ...tripWithStops,
      variants: [
        { ...savedTrip.variants[0]!, days: tripWithStops.days },
        { ...savedTrip.variants[0]!, id: 'variant-2', name: 'Plan 2' },
      ],
    };
    const other: Trip = { ...savedTrip, id: 'trip-2', name: 'Other Loop' };
    async function open(trip: Trip) {
      tripsApi.list.mockReturnValue(of([trip, other]));
      const fixture = TestBed.createComponent(TripsPage);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      const settle = async () => {
        await nextTurn();
        await fixture.whenStable();
      };
      const press = async (name: string) => {
        [...root.querySelectorAll<HTMLElement>('button')]
          .find((b) => b.textContent?.trim() === name)!
          .click();
        await settle();
      };
      const answer = async <T>(late: Subject<T>, value: T) => {
        late.next(value);
        late.complete();
        await settle();
      };
      await press(`Edit ${trip.name}`);
      return {
        root,
        leave: () => fixture.destroy(),
        settle,
        press,
        answer,
        stops: () => root.querySelectorAll('.trip-stop').length,
        name: () => root.querySelector<HTMLInputElement>('#trip-name')?.value,
        text: (role: string) => root.querySelector(`[role="${role}"]`)?.textContent?.trim(),
      };
    }

    it.each(['Edit Other Loop', 'Add trip'])('a late plan switch leaves %s alone', async (next) => {
      const page = await open(twoPlans);
      const late = new Subject<Trip>();
      tripsApi.setActiveVariant.mockReturnValueOnce(late);
      await page.press('Plan 2');
      await page.press('Cancel');
      await page.press(next);
      if (next === 'Add trip') {
        setInput(page.root, 'trip-start', '2026-12-02');
        setInput(page.root, 'trip-end', '2026-12-03');
        await page.settle();
      }
      const before = page.stops();
      await page.answer(late, { ...twoPlans, updatedAt: '2026-11-27T11:00:00.000Z' });
      expect(page.stops()).toBe(before);
      expect(page.root.textContent).not.toContain('Editing Plan 1.');
    });

    it('a place created for a trip that was left is not added to the next one', async () => {
      const page = await open(tripWithStops);
      const late = new Subject<Place>();
      placesApi.create.mockReturnValueOnce(late);
      setInput(page.root, 'new-place-name', 'Late Mill');
      await page.settle();
      await page.press('Create place and add stop');
      await page.press('Cancel');
      await page.press('Edit Other Loop');
      await page.answer(late, { ...harbour, id: 'place-late', name: 'Late Mill' });
      expect(page.stops()).toBe(1);
      expect(page.root.textContent).toContain('Late Mill was created, but not added to a trip.');
    });

    it('a late save does not close the next form, and a late refusal names its trip', async () => {
      const page = await open(tripWithStops);
      const late = new Subject<Trip>();
      tripsApi.update.mockReturnValueOnce(late);
      submit(page.root);
      await page.settle();
      await page.press('Cancel');
      await page.press('Edit Other Loop');
      await page.answer(late, tripWithStops);
      expect(page.name()).toBe('Other Loop');

      const refused = new Subject<Trip>();
      tripsApi.update.mockReturnValueOnce(refused);
      submit(page.root);
      await page.settle();
      await page.press('Cancel');
      await page.press('Edit Coast Loop');
      refused.error(new HttpErrorResponse({ status: 412 }));
      await page.settle();
      expect(page.name()).toBe('Coast Loop');
      expect(page.text('alert')).toBe('Other Loop was not saved.');
    });

    it('stops waiting for a save after 30 seconds', async () => {
      const page = await open(tripWithStops);
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
      try {
        tripsApi.update.mockReturnValueOnce(new Subject<Trip>());
        submit(page.root);
        await page.settle();
        vi.advanceTimersByTime(30_000);
        await page.settle();
        expect(page.text('alert')).toBe(
          'No answer after 30 seconds: Coast Loop may or may not have been saved. Check in another tab before you save it again.',
        );
        expect(page.name()).toBe('Coast Loop');
        submit(page.root);
        await page.settle();
        expect(tripsApi.update).toHaveBeenCalledTimes(2);
      } finally {
        vi.useRealTimers();
      }
    });

    it.each([false, true])(
      'lists a new trip that was saved without an answer, left before the 30 seconds: %s',
      async (early) => {
        const page = await open(savedTrip);
        await page.press('Cancel');
        await page.press('Add trip');
        setInput(page.root, 'trip-name', 'Brand New');
        setInput(page.root, 'trip-start', '2026-12-02');
        setInput(page.root, 'trip-end', '2026-12-03');
        await page.settle();
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
        try {
          tripsApi.create.mockReturnValueOnce(new Subject<Trip>());
          submit(page.root);
          await page.settle();
          tripsApi.list.mockReturnValue(of([savedTrip, { ...other, name: 'Brand New' }]));
          if (early) await page.press('Cancel');
          vi.advanceTimersByTime(30_000);
          await page.settle();
          expect(page.text('alert')).toContain('Brand New may or may not have been saved');
          if (!early) await page.press('Cancel');
          expect(page.root.textContent).toContain('Edit Brand New');
        } finally {
          vi.useRealTimers();
        }
      },
    );

    it('lists a new trip once when its answer comes after Edit has read the list again', async () => {
      const page = await open(savedTrip);
      await page.press('Cancel');
      await page.press('Add trip');
      setInput(page.root, 'trip-name', 'Brand New');
      setInput(page.root, 'trip-start', '2026-12-02');
      setInput(page.root, 'trip-end', '2026-12-03');
      await page.settle();
      const late = new Subject<Trip>();
      tripsApi.create.mockReturnValueOnce(late);
      submit(page.root);
      await page.settle();
      await page.press('Cancel');
      const created = { ...savedTrip, id: 'trip-3', name: 'Brand New' };
      tripsApi.list.mockReturnValue(of([savedTrip, other, created]));
      await page.press('Edit Other Loop');
      await page.answer(late, created);
      await page.press('Cancel');
      expect(page.root.querySelectorAll('.edit-trip')).toHaveLength(3);
    });

    it('a place created while the trip was being saved is not said to be in it', async () => {
      const page = await open(tripWithStops);
      const late = new Subject<Place>();
      placesApi.create.mockReturnValueOnce(late);
      setInput(page.root, 'new-place-name', 'Late Mill');
      await page.settle();
      await page.press('Create place and add stop');
      submit(page.root);
      await page.settle();
      await page.answer(late, { ...harbour, id: 'place-late', name: 'Late Mill' });
      expect(page.root.textContent).toContain('Late Mill was created, but not added to a trip.');
    });

    it('a late save names its trip, and Save pressed meanwhile says that nothing was saved', async () => {
      const page = await open(tripWithStops);
      const late = new Subject<Trip>();
      tripsApi.update.mockReturnValueOnce(late);
      submit(page.root);
      await page.settle();
      submit(page.root);
      await page.settle();
      expect(page.text('alert')).toBeUndefined();
      await page.press('Cancel');
      await page.press('Edit Other Loop');
      setInput(page.root, 'trip-name', 'Other Loop North');
      submit(page.root);
      await page.settle();
      expect(tripsApi.update).toHaveBeenCalledTimes(1);
      expect(page.text('alert')).toBe(
        'Nothing was saved yet: another trip is still being saved. Press Save trip again in a moment.',
      );
      await page.answer(late, tripWithStops);
      expect(page.root.textContent).toContain('Coast Loop was saved.');
      expect(page.text('alert')).toBeUndefined();
      expect(page.root.textContent).not.toContain('Trip saved.');
      expect(page.name()).toBe('Other Loop North');
      submit(page.root);
      await page.settle();
      expect(tripsApi.update).toHaveBeenLastCalledWith(
        other.id,
        expect.objectContaining({ name: 'Other Loop North' }),
        other.updatedAt,
      );
    });

    it('Edit says that it is opening, and its failed read stays out of a new form', async () => {
      const page = await open(savedTrip);
      await page.press('Cancel');
      const late = new Subject<Trip[]>();
      tripsApi.list.mockReturnValue(late);
      await page.press('Edit Coast Loop');
      expect(page.root.querySelector('.edit-trip')?.textContent?.trim()).toBe(
        'Opening Coast Loop…',
      );
      await page.press('Add trip');
      late.error(new Error('offline'));
      await page.settle();
      expect(page.root.textContent).not.toContain('Could not load trips and places.');
      await page.press('Cancel');
      expect(page.root.querySelector('.edit-trip')?.textContent?.trim()).toBe('Edit Coast Loop');
      await page.press('Edit Coast Loop');
      expect(page.text('alert')).toBe('Could not load trips and places. Try again.');
      expect(page.root.querySelector('.edit-trip')?.textContent?.trim()).toBe('Edit Coast Loop');
    });

    it('does nothing more when the page is left while Edit reads', async () => {
      const page = await open(savedTrip);
      await page.press('Cancel');
      const late = new Subject<Trip[]>();
      tripsApi.list.mockReturnValue(late);
      await page.press('Edit Coast Loop');
      page.leave();
      late.next([savedTrip]);
      late.complete();
      await nextTurn();
      // An Angular error here (NG0911) is an unhandled rejection, which fails the run.
      expect(page.root.querySelector('#trip-form')).toBeNull();
    });

    it('Edit opens the trip and its places as saved now', async () => {
      const mill = { ...harbour, id: 'place-mill', name: 'New Mill' };
      const page = await open(savedTrip);
      await page.press('Cancel');
      const days = [{ date: '2026-12-02', stops: [mill.id] }];
      tripsApi.list.mockReturnValue(of([{ ...savedTrip, name: 'Renamed Loop', days }]));
      placesApi.list.mockReturnValue(of([harbour, ridge, mill]));
      await page.press('Edit Coast Loop');
      expect(page.name()).toBe('Renamed Loop');
      expect(page.root.querySelector('.trip-stop')?.textContent).toContain('New Mill');
    });

    it('says that a trip is deleted, on Edit and on Save', async () => {
      const page = await open(savedTrip);
      tripsApi.update.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 404 })));
      submit(page.root);
      await page.settle();
      expect(page.text('alert')).toBe(
        'Nothing was saved: this trip has been deleted. What you typed is still here.',
      );
      await page.press('Cancel');
      tripsApi.list.mockReturnValue(of([other]));
      page.root.querySelector<HTMLElement>('.edit-trip')!.focus();
      await page.press('Edit Coast Loop');
      expect(page.root.querySelector('#trip-form')).toBeNull();
      expect(page.text('alert')).toBe('Coast Loop has been deleted.');
      expect(document.activeElement).toBe(page.root.querySelector('#trips-title'));
    });
  });

  it('the trip editor map has no "Use map centre" button (F-004-T04)', async () => {
    tripsApi.list.mockReturnValue(of([tripWithStops]));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')?.click();
    await fixture.whenStable();

    expect(root.querySelector('hobo-map-view')).not.toBeNull();
    expect(root.querySelector('.hobo-map-view__center')).toBeNull();
  });

  it('shows km and time per leg through the adapter, and asks again only for a new leg', async () => {
    tripsApi.list.mockReturnValue(of([tripWithStops]));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')?.click();
    await fixture.whenStable();
    await nextTurn();
    await fixture.whenStable();

    // Ridge View has no location: legs are Harbour Base → Harbour and Harbour → Harbour Base.
    expect(mapsApi.route).toHaveBeenCalledTimes(2);
    const legs = [...root.querySelectorAll('.day-legs li')].map((li) => li.textContent);
    expect(legs).toEqual([
      'Harbour Base to Harbour: 12.5 km, 1 h 15 min',
      'Harbour to Harbour Base: 12.5 km, 1 h 15 min',
    ]);

    mapsApi.route.mockClear();
    root.querySelector<HTMLButtonElement>('.trip-stop .stop-actions button:last-child')?.click();
    await fixture.whenStable();
    await nextTurn();
    expect(mapsApi.route).not.toHaveBeenCalled();
  });

  it('shows a leg as loading, not as failed, while its route is asked for', async () => {
    const pending = new Subject<RouteResult>();
    mapsApi.route.mockReturnValue(pending);
    tripsApi.list.mockReturnValue(of([tripWithStops]));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')?.click();
    fixture.detectChanges();
    await nextTurn();
    fixture.detectChanges();

    expect(root.querySelector('.day-legs li')?.textContent).toContain('loading…');
    pending.next({ distanceMetres: 12_500, travelMinutes: 75 } as RouteResult);
    pending.complete();
    await fixture.whenStable();
    await nextTurn();
    await fixture.whenStable();
    expect(root.querySelector('.day-legs li')?.textContent).toContain('12.5 km');
  });

  it('says so when a leg cannot be fetched', async () => {
    mapsApi.route.mockReturnValue(
      throwError(() => new MapsApiError(429, 'quota_exceeded', ['Routing quota used up.'])),
    );
    tripsApi.list.mockReturnValue(of([tripWithStops]));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')?.click();
    await fixture.whenStable();
    await nextTurn();
    await fixture.whenStable();

    expect(root.querySelector('#leg-error')?.textContent).toContain('Routing quota used up.');
    expect(root.querySelector('.day-legs li')?.textContent).toContain('not available');
  });

  it('shows km, travel time, time on site and total for the whole trip or the days ticked, and draws them', async () => {
    mapsApi.route.mockImplementation((request: { from: MapPoint; to: MapPoint }) =>
      of({
        provider: 'test',
        profile: 'driving-car',
        from: request.from,
        to: request.to,
        distanceMetres: 10_000,
        travelMinutes: 15,
        geometry: [request.from, request.to],
      } as RouteResult),
    );
    const stay = { ...harbour, timeSpent: '2h' as const };
    const located = { ...ridge, location: { lat: 45.6, lng: 12.5 } };
    placesApi.list.mockReturnValue(of([stay, located]));
    tripsApi.list.mockReturnValue(of([tripWithStops]));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')!.click();
    await fixture.whenStable();
    await nextTurn();
    await fixture.whenStable();

    // Home -> Harbour -> Ridge View on day 1, Ridge View -> Home on day 2: 10 km and 15 min each.
    expect(mapsApi.route).toHaveBeenCalledTimes(3);
    const totals = () =>
      [...root.querySelectorAll('#summary-totals > div')]
        .map(
          (row) =>
            `${row.querySelector('dt')!.textContent} ${row.querySelector('dd')!.textContent}`,
        )
        .join(' | ');
    const map = () =>
      fixture.debugElement.query(By.directive(MapView)).componentInstance as MapView;
    expect(totals()).toBe(
      'Distance 30 km | Travel time 45 min | Time on site 2 h | Total 2 h 45 min',
    );
    expect(root.querySelector('#summary-missing')).toBeNull();
    expect(map().routes()).toHaveLength(3);
    expect(
      map()
        .markers()
        .map((marker) => marker.label),
    ).toEqual(['Harbour Base', 'Harbour', 'Ridge View']);

    // The last day carries only the way back home.
    root.querySelectorAll<HTMLInputElement>('.shown-day input')[1]!.click();
    await fixture.whenStable();
    expect(totals()).toBe(
      'Distance 10 km | Travel time 15 min | Time on site 0 min | Total 15 min',
    );
    expect(map().routes()).toEqual([[located.location, home.location]]);

    root.querySelector<HTMLButtonElement>('.shown-days button')!.click();
    await fixture.whenStable();
    expect(totals()).toContain('Distance 30 km');
  });

  it('counts a leg it could not fetch as missing in the summary', async () => {
    mapsApi.route.mockReturnValue(
      throwError(() => new MapsApiError(429, 'quota_exceeded', ['Routing quota used up.'])),
    );
    tripsApi.list.mockReturnValue(of([tripWithStops]));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')!.click();
    await fixture.whenStable();
    await nextTurn();
    await fixture.whenStable();

    expect(root.querySelector('#summary-missing')?.textContent).toContain(
      'Legs with no distance: 2',
    );
  });

  it('filters places by search, category and tag, then saves the selected stop and endpoints', async () => {
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('#add-trip')?.click();
    await fixture.whenStable();

    setInput(root, 'trip-name', 'Coast Loop');
    setInput(root, 'trip-start', '2026-12-02');
    setInput(root, 'trip-end', '2026-12-03');
    setSelect(root, 'from-choice', 'place:place-harbour');
    setSelect(root, 'to-choice', 'custom');
    await fixture.whenStable();
    expect(root.querySelector('#to-custom-name')).not.toBeNull();
    setInput(root, 'to-custom-name', 'Ridge Trailhead');
    setInput(root, 'stop-search', 'ridge');
    setSelect(root, 'stop-category', 'Outdoors');
    setSelect(root, 'stop-tag', 'viewpoint');
    await fixture.whenStable();

    expect(root.querySelectorAll('#place-candidates li')).toHaveLength(1);
    expect(root.querySelector('#place-candidates')?.textContent).toContain('Ridge View');
    setSelect(root, 'stop-date', '2026-12-03');
    root.querySelector<HTMLButtonElement>('#place-candidates button')?.click();
    await fixture.whenStable();
    submit(root);
    await nextTurn();
    await fixture.whenStable();

    expect(tripsApi.create).toHaveBeenCalledWith({
      name: 'Coast Loop',
      startDate: '2026-12-02',
      endDate: '2026-12-03',
      from: { name: 'Harbour', location: harbour.location, placeId: harbour.id },
      to: { name: 'Ridge Trailhead', location: null, placeId: null },
      days: [
        { date: '2026-12-02', stops: [] },
        { date: '2026-12-03', stops: [ridge.id] },
      ],
    });
  });

  it('creates a place from the editor and adds it as a stop', async () => {
    const newPlace = { ...ridge, id: 'place-new', name: 'New Lookout' };
    placesApi.create.mockReturnValueOnce(of(newPlace));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('#add-trip')?.click();
    await fixture.whenStable();
    setInput(root, 'trip-name', 'Lookout Day');
    setInput(root, 'trip-start', '2026-12-02');
    setInput(root, 'trip-end', '2026-12-02');
    setInput(root, 'new-place-name', 'New Lookout');
    await fixture.whenStable();
    root.querySelector<HTMLButtonElement>('#create-and-add-place')?.click();
    await fixture.whenStable();

    expect(placesApi.create).toHaveBeenCalledWith({ name: 'New Lookout' });
    expect(root.querySelector('#trip-days')?.textContent).toContain('New Lookout');
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'New Lookout was added to the trip.',
    );
  });

  it('edits a saved trip and updates it through TripsApi', async () => {
    const otherTrip = { ...savedTrip, id: 'trip-2', name: 'Other trip' };
    tripsApi.list.mockReturnValue(of([otherTrip, savedTrip]));
    const updated = { ...savedTrip, name: 'Coast Loop Extended' };
    tripsApi.update.mockReturnValueOnce(of(updated));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelectorAll<HTMLButtonElement>('.edit-trip')[1].click();
    await fixture.whenStable();
    setInput(root, 'trip-name', 'Coast Loop Extended');
    submit(root);
    await nextTurn();
    await fixture.whenStable();

    expect(tripsApi.update).toHaveBeenCalledWith(
      'trip-1',
      expect.objectContaining({ name: 'Coast Loop Extended', days: savedTrip.days }),
      savedTrip.updatedAt,
    );
    expect(root.querySelector('[role="status"]')?.textContent).toContain('Trip saved.');
    expect(root.textContent).toContain('Other trip');
    expect(root.textContent).toContain('Coast Loop Extended');
  });

  describe('keeps keyboard focus when the pressed button goes away (B-015)', () => {
    const open = async (trip: Trip = tripWithStops) => {
      tripsApi.list.mockReturnValue(of([trip]));
      const fixture = TestBed.createComponent(TripsPage);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      const press = async (text: string) => {
        const button = [...root.querySelectorAll('button')].find(
          (candidate) => candidate.textContent?.trim() === text,
        )!;
        button.focus();
        button.click();
        await fixture.whenStable();
      };
      const focused = () =>
        document.activeElement?.id || document.activeElement?.textContent?.trim();
      return { root, fixture, press, focused };
    };

    it('moves to the editor title when a trip is added or edited', async () => {
      const { press, focused } = await open();
      await press('Add trip');
      expect(focused()).toBe('trip-form-title');
      await press('Cancel');
      await press('Edit Coast Loop');
      expect(focused()).toBe('trip-form-title');
    });

    it('returns to the name field after creating a place', async () => {
      placesApi.create.mockReturnValueOnce(of({ ...ridge, id: 'place-new', name: 'New Lookout' }));
      const { root, fixture, press, focused } = await open();
      await press('Edit Coast Loop');
      setInput(root, 'new-place-name', 'New Lookout');
      await fixture.whenStable();
      await press('Create place and add stop');
      expect(focused()).toBe('new-place-name');
    });

    it('follows the moved stop, on a control that still works', async () => {
      const { press, focused } = await open({
        ...tripWithStops,
        days: [
          { date: '2026-12-02', stops: [harbour.id, ridge.id, 'place-gone'] },
          { date: '2026-12-03', stops: [] },
        ],
      });
      await press('Edit Coast Loop');
      await press('Move Harbour down');
      expect(focused()).toBe('Move Harbour down');
      await press('Move Harbour down');
      expect(focused()).toBe('Move Harbour up');
      await press('Move Harbour to 2026-12-03');
      // Not the button that would send it back on a second Enter (review of #126).
      expect(focused()).toBe('day-2026-12-03');
    });

    it('says the new position after every move, also twice within one day', async () => {
      const { root, press } = await open({
        ...tripWithStops,
        days: [
          { date: '2026-12-02', stops: [harbour.id, ridge.id, 'place-gone'] },
          { date: '2026-12-03', stops: [] },
        ],
      });
      const said = () => root.querySelector('[role="status"]')?.textContent?.trim();
      await press('Edit Coast Loop');
      await press('Move Harbour down');
      expect(said()).toBe('Harbour is now stop 2 of 3.');
      await press('Move Harbour down');
      expect(said()).toBe('Harbour is now stop 3 of 3.');
      await press('Move Harbour to 2026-12-03');
      expect(said()).toBe('Harbour moved to 2026-12-03, stop 1 of 1.');
    });

    it('follows a stop moved in the what-if and says its position', async () => {
      const { root, press, focused } = await open({
        ...tripWithStops,
        days: [
          { date: '2026-12-02', stops: [] },
          { date: '2026-12-03', stops: [harbour.id, ridge.id, 'place-gone'] },
        ],
      });
      const said = () => root.querySelector('[role="status"]')?.textContent?.trim();
      await press('Edit Coast Loop');
      await press('Try another order or fewer stops');
      await press('Move Harbour later');
      expect(focused()).toBe('Move Harbour later');
      expect(said()).toBe('In the what-if, Harbour is now stop 2 of 3.');
      await press('Move Harbour later');
      expect(focused()).toBe('Move Harbour earlier');
      expect(said()).toBe('In the what-if, Harbour is now stop 3 of 3.');
    });

    it('moves to the day title and says so when a stop is removed', async () => {
      const { root, press, focused } = await open();
      await press('Edit Coast Loop');
      await press('Remove Ridge View');
      expect(focused()).toBe('day-2026-12-02');
      expect(root.querySelector('[role="status"]')?.textContent).toContain(
        'Ridge View was removed from 2026-12-02.',
      );
    });

    it('moves to the What if title when a what-if opens, is discarded or is applied', async () => {
      const { root, press, focused } = await open();
      await press('Edit Coast Loop');
      for (const text of [
        'Try another order or fewer stops',
        'Discard what-if',
        'Try another order or fewer stops',
        'Apply what-if',
      ]) {
        root.querySelector<HTMLElement>('#trip-name')!.focus();
        await press(text);
        expect(focused(), text).toBe('what-if-title');
      }
    });
  });

  it('reorders and moves stops with keyboard controls, then persists the order', async () => {
    tripsApi.list.mockReturnValue(of([tripWithStops]));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')?.click();
    await fixture.whenStable();

    const moveUp = [...root.querySelectorAll<HTMLButtonElement>('#trip-days button')].find(
      (button) => button.textContent?.trim() === 'Move Ridge View up',
    );
    expect(moveUp).toBeDefined();
    moveUp?.click();
    await fixture.whenStable();

    const moveDay = [...root.querySelectorAll<HTMLButtonElement>('#trip-days button')].find(
      (button) => button.textContent?.trim() === 'Move Harbour to 2026-12-03',
    );
    expect(moveDay).toBeDefined();
    moveDay?.click();
    await fixture.whenStable();
    submit(root);
    await nextTurn();
    await fixture.whenStable();

    expect(tripsApi.update).toHaveBeenCalledWith(
      tripWithStops.id,
      expect.objectContaining({
        days: [
          { date: '2026-12-02', stops: [ridge.id] },
          { date: '2026-12-03', stops: [harbour.id] },
        ],
      }),
      tripWithStops.updatedAt,
    );
  });

  it('reorders and moves stops by dragging them to a day position', async () => {
    tripsApi.list.mockReturnValue(of([tripWithStops]));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')?.click();
    await fixture.whenStable();
    let draggedId = '';
    const dataTransfer = {
      setData(_type: string, value: string) {
        draggedId = value;
      },
      getData() {
        return draggedId;
      },
    } as unknown as DataTransfer;
    const source = root.querySelector<HTMLElement>('[data-stop-id="place-harbour"]')!;
    const target = root.querySelector<HTMLElement>('[data-stop-id="place-ridge"]')!;
    const dragStart = new Event('dragstart', { bubbles: true });
    Object.defineProperty(dragStart, 'dataTransfer', { value: dataTransfer });
    source.dispatchEvent(dragStart);
    const drop = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(drop, 'dataTransfer', { value: dataTransfer });
    target.dispatchEvent(drop);
    await fixture.whenStable();

    const firstDay = root.querySelector<HTMLElement>('#day-2026-12-02')?.parentElement;
    const firstDayText = firstDay?.textContent ?? '';
    expect(firstDayText.indexOf('Ridge View')).toBeLessThan(firstDayText.indexOf('Harbour'));

    draggedId = '';
    const movedStop = root.querySelector<HTMLElement>('[data-stop-id="place-ridge"]')!;
    const secondDragStart = new Event('dragstart', { bubbles: true });
    Object.defineProperty(secondDragStart, 'dataTransfer', { value: dataTransfer });
    movedStop.dispatchEvent(secondDragStart);
    const secondDrop = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(secondDrop, 'dataTransfer', { value: dataTransfer });
    root.querySelector('#day-2026-12-03')?.dispatchEvent(secondDrop);
    await fixture.whenStable();

    expect(root.querySelector('#day-2026-12-03')?.parentElement?.textContent).toContain(
      'Ridge View',
    );
    expect(root.querySelector('#day-2026-12-02')?.parentElement?.textContent).not.toContain(
      'Ridge View',
    );
  });

  it('reports a load failure without hiding the Trips page', async () => {
    tripsApi.list.mockReturnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();

    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent,
    ).toContain('Could not load trips and places. Try again.');
  });

  it('reports place creation failures and keeps the editor available', async () => {
    placesApi.create.mockReturnValueOnce(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('#add-trip')?.click();
    await fixture.whenStable();
    setInput(root, 'trip-start', '2026-12-02');
    setInput(root, 'trip-end', '2026-12-02');
    setInput(root, 'new-place-name', 'Offline Lookout');
    await fixture.whenStable();
    root.querySelector<HTMLButtonElement>('#create-and-add-place')?.click();
    await nextTurn();
    await fixture.whenStable();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Could not create the place. Try again.',
    );
    expect(root.querySelector('#trip-form')).not.toBeNull();
  });

  it('disables place creation without a name or an active day', async () => {
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('#add-trip')?.click();
    await fixture.whenStable();
    const createButton = root.querySelector<HTMLButtonElement>('#create-and-add-place')!;
    expect(createButton.disabled).toBe(true);
    setInput(root, 'new-place-name', 'No date place');
    await fixture.whenStable();
    expect(createButton.disabled).toBe(true);

    expect(placesApi.create).not.toHaveBeenCalled();
  });

  it('shows API validation errors when saving fails', async () => {
    tripsApi.create.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { errors: ['The trip dates are invalid'] },
          }),
      ),
    );
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('#add-trip')?.click();
    await fixture.whenStable();
    setInput(root, 'trip-name', 'Invalid dates');
    setInput(root, 'trip-start', '2026-12-03');
    setInput(root, 'trip-end', '2026-12-02');
    submit(root);
    await nextTurn();
    await fixture.whenStable();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'The trip dates are invalid',
    );
    expect(root.querySelector('#trip-form')).not.toBeNull();
  });

  it('removes a stop from its day', async () => {
    tripsApi.list.mockReturnValue(of([savedTrip]));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')?.click();
    await fixture.whenStable();
    const removeButton = [...root.querySelectorAll<HTMLButtonElement>('#trip-days button')].find(
      (button) => button.textContent?.includes('Remove Ridge View'),
    );
    expect(removeButton).toBeDefined();
    removeButton?.click();
    await fixture.whenStable();

    expect(root.querySelector('#trip-days')?.textContent).not.toContain('Remove Ridge View');
    expect(root.querySelector('#trip-days')?.textContent).toContain('No stops for this day.');
  });

  it('edits trips with no endpoints and can clear both endpoint choices', async () => {
    const trip = { ...savedTrip, from: null, to: null };
    tripsApi.list.mockReturnValue(of([trip]));
    tripsApi.update.mockReturnValueOnce(of(trip));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')?.click();
    await fixture.whenStable();
    expect(root.querySelector<HTMLSelectElement>('#from-choice')?.value).toBe('none');
    expect(root.querySelector<HTMLSelectElement>('#to-choice')?.value).toBe('none');
    setSelect(root, 'from-choice', 'none');
    setSelect(root, 'to-choice', 'none');
    submit(root);
    await nextTurn();
    await fixture.whenStable();

    expect(tripsApi.update).toHaveBeenCalledWith(
      trip.id,
      expect.objectContaining({ from: null, to: null }),
      trip.updatedAt,
    );
  });

  it('edits a trip whose endpoint is a saved place', async () => {
    const trip = {
      ...savedTrip,
      from: { name: harbour.name, location: harbour.location, placeId: harbour.id },
      to: null,
    };
    tripsApi.list.mockReturnValue(of([trip]));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')?.click();
    await fixture.whenStable();

    expect(root.querySelector<HTMLSelectElement>('#from-choice')?.value).toBe(
      `place:${harbour.id}`,
    );
    expect(root.querySelector<HTMLSelectElement>('#to-choice')?.value).toBe('none');
  });

  it('keeps an invalid new trip open and reports required fields', async () => {
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('#add-trip')?.click();
    await fixture.whenStable();
    submit(root);
    await fixture.whenStable();

    expect(tripsApi.create).not.toHaveBeenCalled();
    expect(root.querySelector('#trip-form')).not.toBeNull();
    expect(root.querySelector('#trip-name-error')?.textContent).toContain(
      'A trip name is required.',
    );
    expect(root.querySelector('#trip-start-error')?.textContent).toContain(
      'A start date is required.',
    );
    expect(root.querySelector('#trip-end-error')?.textContent).toContain(
      'An end date is required.',
    );
  });

  it('creates a trip with null endpoints when no home place is configured', async () => {
    tripsApi.getSettings.mockReturnValue(of({ home: null }));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('#add-trip')?.click();
    await fixture.whenStable();
    setInput(root, 'trip-name', 'No home trip');
    setInput(root, 'trip-start', '2026-12-02');
    setInput(root, 'trip-end', '2026-12-02');
    submit(root);
    await nextTurn();
    await fixture.whenStable();

    expect(tripsApi.create).toHaveBeenCalledWith(expect.objectContaining({ from: null, to: null }));
  });

  it('edits custom endpoints when no home place is configured', async () => {
    tripsApi.getSettings.mockReturnValue(of({ home: null }));
    const trip = {
      ...savedTrip,
      from: { name: 'Trailhead', location: null, placeId: null },
      to: null,
    };
    tripsApi.list.mockReturnValue(of([trip]));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')?.click();
    await fixture.whenStable();

    expect(root.querySelector<HTMLSelectElement>('#from-choice')?.value).toBe('custom');
    expect(root.querySelector<HTMLInputElement>('#from-custom-name')?.value).toBe('Trailhead');
    expect(root.querySelector<HTMLSelectElement>('#to-choice')?.value).toBe('none');
  });

  it('cancels trip editing and returns to the saved trips', async () => {
    tripsApi.list.mockReturnValue(of([savedTrip]));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')?.click();
    await fixture.whenStable();
    root.querySelector<HTMLButtonElement>('.form-actions button[type="button"]')?.click();
    await fixture.whenStable();

    expect(root.querySelector('#trip-form')).toBeNull();
    expect(root.textContent).toContain('Coast Loop');
  });

  it('edits an endpoint that no longer matches a saved place as a custom endpoint', async () => {
    const trip = {
      ...savedTrip,
      from: { name: 'Harbour Base', location: { lat: 45.4, lng: 13.2 }, placeId: null },
      to: { name: 'Old Summit', location: null, placeId: null },
    };
    tripsApi.list.mockReturnValue(of([trip]));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')?.click();
    await fixture.whenStable();

    expect(root.querySelector<HTMLSelectElement>('#from-choice')?.value).toBe('custom');
    expect(root.querySelector<HTMLInputElement>('#from-custom-name')?.value).toBe('Harbour Base');
    expect(root.querySelector<HTMLSelectElement>('#to-choice')?.value).toBe('custom');
    expect(root.querySelector<HTMLInputElement>('#to-custom-name')?.value).toBe('Old Summit');
  });

  it('falls back to a general message for non-HTTP save errors', async () => {
    tripsApi.create.mockReturnValueOnce(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('#add-trip')?.click();
    await fixture.whenStable();
    setInput(root, 'trip-name', 'Offline trip');
    setInput(root, 'trip-start', '2026-12-02');
    setInput(root, 'trip-end', '2026-12-02');
    submit(root);
    await nextTurn();
    await fixture.whenStable();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Could not save the trip. Check its details and try again.',
    );
  });

  it('shows an unknown stop label when a referenced place is unavailable', async () => {
    const trip = { ...savedTrip, days: [{ date: savedTrip.startDate, stops: ['missing-place'] }] };
    tripsApi.list.mockReturnValue(of([trip]));
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')?.click();
    await fixture.whenStable();

    expect(root.querySelector('#trip-days')?.textContent).toContain('Unknown place');
  });

  it('announces when filters have no place matches', async () => {
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('#add-trip')?.click();
    await fixture.whenStable();
    setInput(root, 'stop-search', 'not a saved place');
    await fixture.whenStable();

    expect(root.textContent).toContain('No places match these filters.');
  });

  it('does not add a stop when the date range has no days', async () => {
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('#add-trip')?.click();
    await fixture.whenStable();
    root.querySelector<HTMLInputElement>('#trip-start')!.value = '';
    root
      .querySelector<HTMLInputElement>('#trip-start')!
      .dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector<HTMLInputElement>('#trip-end')!.value = '';
    root
      .querySelector<HTMLInputElement>('#trip-end')!
      .dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    root.querySelector<HTMLButtonElement>('#place-candidates button')?.click();
    await fixture.whenStable();

    expect(root.querySelector('#trip-days')?.textContent).toBe('');
    expect(root.querySelector('section > [role="status"]')).toBeNull();
  });

  it('falls back to the first day when the selected stop date leaves the trip range', async () => {
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('#add-trip')?.click();
    await fixture.whenStable();
    setInput(root, 'trip-start', '2026-12-02');
    setInput(root, 'trip-end', '2026-12-03');
    await fixture.whenStable();
    setSelect(root, 'stop-date', '2026-12-03');
    setInput(root, 'trip-end', '2026-12-02');
    await fixture.whenStable();

    expect(root.querySelector<HTMLSelectElement>('#stop-date')?.value).toBe('2026-12-02');
  });

  it('uses the general save message for malformed API error details', async () => {
    tripsApi.create.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { errors: ['Valid error', 42] },
          }),
      ),
    );
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('#add-trip')?.click();
    await fixture.whenStable();
    setInput(root, 'trip-name', 'Malformed API error');
    setInput(root, 'trip-start', '2026-12-02');
    setInput(root, 'trip-end', '2026-12-02');
    submit(root);
    await nextTurn();
    await fixture.whenStable();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Could not save the trip. Check its details and try again.',
    );
  });

  it('uses the general save message when an HTTP error has no body', async () => {
    tripsApi.create.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 503, error: null })),
    );
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('#add-trip')?.click();
    await fixture.whenStable();
    setInput(root, 'trip-name', 'Unavailable service');
    setInput(root, 'trip-start', '2026-12-02');
    setInput(root, 'trip-end', '2026-12-02');
    submit(root);
    await nextTurn();
    await fixture.whenStable();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Could not save the trip. Check its details and try again.',
    );
  });

  it('connects the trip editor to the places and trip HTTP endpoints', async () => {
    TestBed.overrideProvider(TripsApi, { useFactory: () => new TripsApi() });
    TestBed.overrideProvider(PlacesApi, { useFactory: () => new PlacesApi() });
    const fixture = TestBed.createComponent(TripsPage);
    const root = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/trips').flush([]);
    http.expectOne('/api/settings').flush({ home });
    http.expectOne('/api/places').flush([]);
    await fixture.whenStable();

    root.querySelector<HTMLButtonElement>('#add-trip')?.click();
    await fixture.whenStable();
    setInput(root, 'trip-name', 'Harbour Walk');
    setInput(root, 'trip-start', '2026-12-02');
    setInput(root, 'trip-end', '2026-12-02');
    setInput(root, 'new-place-name', 'New Harbour');
    await fixture.whenStable();
    root.querySelector<HTMLButtonElement>('#create-and-add-place')?.click();
    await fixture.whenStable();

    const placeRequest = http.expectOne('/api/places');
    expect(placeRequest.request.method).toBe('POST');
    expect(placeRequest.request.body).toEqual({ name: 'New Harbour' });
    const newPlace = { ...harbour, id: 'place-new', name: 'New Harbour' };
    placeRequest.flush(newPlace);
    await fixture.whenStable();

    submit(root);
    await fixture.whenStable();

    const request = http.expectOne('/api/trips');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'Harbour Walk',
      startDate: '2026-12-02',
      endDate: '2026-12-02',
      from: home,
      to: home,
      days: [{ date: '2026-12-02', stops: [newPlace.id] }],
    });
    request.flush({
      ...savedTrip,
      name: 'Harbour Walk',
      startDate: '2026-12-02',
      endDate: '2026-12-02',
      days: [{ date: '2026-12-02', stops: [newPlace.id] }],
    });
    await nextTurn();
    await fixture.whenStable();
    expect(root.querySelector('[role="status"]')?.textContent).toContain('Trip saved.');
    http.verify();
  });
  it('never shows or prints the private notes of a place (F-008-T07)', async () => {
    tripsApi.list.mockReturnValue(of([tripWithStops]));
    placesApi.list.mockReturnValue(
      of([{ ...harbour, privateNotes: 'Spare key under the blue pot' }, ridge]),
    );
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')!.click();
    await fixture.whenStable();

    expect(root.textContent).toContain('Harbour');
    expect(root.textContent).not.toContain('Spare key');
  });

  it('prints the itinerary with its name, dates and ends (F-008-T02)', async () => {
    tripsApi.list.mockReturnValue(of([tripWithStops]));
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const fixture = TestBed.createComponent(TripsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-trip')!.click();
    await fixture.whenStable();

    const heading = root.querySelector('.print-heading')!;
    expect(heading.querySelector('h2')?.textContent).toBe('Coast Loop');
    expect(heading.textContent).toContain('2026-12-02 – 2026-12-03');
    expect(heading.textContent).toContain('Start: Harbour Base · End: Harbour Base');
    root.querySelector<HTMLButtonElement>('#print-trip')!.click();
    expect(print).toHaveBeenCalledOnce();
    print.mockRestore();
  });

  describe('plans (F-006-T02)', () => {
    const twoPlans: Trip = {
      ...tripWithStops,
      days: [
        { date: '2026-12-02', stops: [harbour.id] },
        { date: '2026-12-03', stops: [] },
      ],
      variants: [
        {
          id: 'variant-1',
          name: 'Plan 1',
          days: [
            { date: '2026-12-02', stops: [harbour.id] },
            { date: '2026-12-03', stops: [] },
          ],
        },
        {
          id: 'variant-2',
          name: 'Plan 2',
          days: [
            { date: '2026-12-02', stops: [] },
            { date: '2026-12-03', stops: [] },
          ],
        },
      ],
      activeVariantId: 'variant-1',
    };

    const openEditor = async (trip: Trip) => {
      tripsApi.list.mockReturnValue(of([trip]));
      const fixture = TestBed.createComponent(TripsPage);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      root.querySelector<HTMLButtonElement>('.edit-trip')!.click();
      await fixture.whenStable();
      await nextTurn();
      await fixture.whenStable();
      return { fixture, root };
    };

    it('shows one tab per plan, the active one selected, with the stops as its panel', async () => {
      const { root } = await openEditor(twoPlans);

      const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tablist"] [role="tab"]')];
      expect(tabs.map((tab) => tab.textContent?.trim())).toEqual(['Plan 1', 'Plan 2']);
      expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual(['true', 'false']);
      expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1]);
      const panel = root.querySelector('#trip-days')!;
      expect(panel.getAttribute('role')).toBe('tabpanel');
      expect(panel.getAttribute('aria-labelledby')).toBe('variant-tab-variant-1');
    });

    it('moves focus between tabs with the arrow keys, Home and End', async () => {
      const { root } = await openEditor(twoPlans);
      const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
      tabs[0]!.focus();

      tabs[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      expect(document.activeElement).toBe(tabs[1]);
      tabs[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      expect(document.activeElement).toBe(tabs[0]);
      tabs[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
      expect(document.activeElement).toBe(tabs[1]);
      tabs[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
      expect(document.activeElement).toBe(tabs[0]);
      expect(tripsApi.setActiveVariant).not.toHaveBeenCalled();
    });

    it('switches to another plan through TripsApi and shows its stops', async () => {
      const switched: Trip = {
        ...twoPlans,
        days: twoPlans.variants[1]!.days,
        activeVariantId: 'variant-2',
      };
      tripsApi.setActiveVariant.mockReturnValueOnce(of(switched));
      const { fixture, root } = await openEditor(twoPlans);
      expect(root.querySelectorAll('.trip-stop')).toHaveLength(1);

      root.querySelectorAll<HTMLButtonElement>('[role="tab"]')[1]!.click();
      await nextTurn();
      await fixture.whenStable();

      expect(tripsApi.setActiveVariant).toHaveBeenCalledWith(
        'trip-1',
        'variant-2',
        savedTrip.updatedAt,
      );
      expect(root.querySelectorAll('.trip-stop')).toHaveLength(0);
      const tabs = [...root.querySelectorAll('[role="tab"]')];
      expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual(['false', 'true']);
      expect(root.querySelector('[role="status"]')?.textContent).toContain('Editing Plan 2.');
    });

    it('refuses to switch plans while the stops have unsaved changes', async () => {
      const { fixture, root } = await openEditor(twoPlans);
      root.querySelector<HTMLButtonElement>('.trip-stop .stop-actions button:last-child')!.click();
      await fixture.whenStable();

      root.querySelectorAll<HTMLButtonElement>('[role="tab"]')[1]!.click();
      await fixture.whenStable();

      expect(tripsApi.setActiveVariant).not.toHaveBeenCalled();
      expect(root.querySelector('[role="status"]')?.textContent).toContain(
        'Save or cancel your stop changes before switching plans.',
      );
    });

    it('copies the plan being edited', async () => {
      tripsApi.duplicateVariant.mockReturnValueOnce(of(twoPlans));
      const { fixture, root } = await openEditor(tripWithStops);
      expect(root.querySelector('#variant-comparison')).toBeNull();

      root.querySelector<HTMLButtonElement>('#copy-variant')!.click();
      await nextTurn();
      await fixture.whenStable();

      expect(tripsApi.duplicateVariant).toHaveBeenCalledWith(
        'trip-1',
        'variant-1',
        savedTrip.updatedAt,
      );
      expect(root.querySelectorAll('[role="tab"]')).toHaveLength(2);
    });

    describe('dates that change (F-042)', () => {
      const [first, second] = twoPlans.variants;
      const fullPlans: Trip = {
        ...twoPlans,
        variants: [
          first!,
          {
            ...second!,
            days: [
              { date: '2026-12-02', stops: [ridge.id] },
              { date: '2026-12-03', stops: [harbour.id, ridge.id] },
            ],
          },
        ],
      };
      const openDates = async (trip: Trip) => {
        const { fixture, root } = await openEditor(trip);
        const text = (id: string) => root.querySelector(`#${id}`)?.textContent?.trim();
        const setDates = async (start: string, end: string) => {
          setInput(root, 'trip-start', start);
          setInput(root, 'trip-end', end);
          await fixture.whenStable();
        };
        const stopsByDay = () =>
          [...root.querySelectorAll('.trip-day')].map((day) => [
            day.querySelector('h3')!.textContent!.trim(),
            [...day.querySelectorAll('.trip-stop > span')].map((stop) => stop.textContent!.trim()),
          ]);
        return { fixture, root, text, setDates, stopsByDay };
      };

      it('moves the stops with the start, says so, and saves them on their new days (F-042-T03)', async () => {
        const { fixture, root, text, setDates, stopsByDay } = await openDates(fullPlans);
        expect(root.querySelector('#dates-note')!.closest('[role="status"]')).not.toBeNull();
        expect(text('dates-note')).toBe('');

        await setDates('2027-01-01', '2027-01-03');
        expect(text('dates-note')).toBe(
          'All stops move with the start date, 30 days later: day 1 stays day 1, in every plan.',
        );
        expect(text('dates-warning')).toBe('');
        expect(stopsByDay()).toEqual([
          ['2027-01-01', ['Harbour']],
          ['2027-01-02', []],
          ['2027-01-03', []],
        ]);

        submit(root);
        await nextTurn();
        await fixture.whenStable();
        expect(tripsApi.update).toHaveBeenCalledWith(
          'trip-1',
          expect.objectContaining({
            startDate: '2027-01-01',
            endDate: '2027-01-03',
            days: [
              { date: '2027-01-01', stops: [harbour.id] },
              { date: '2027-01-02', stops: [] },
              { date: '2027-01-03', stops: [] },
            ],
          }),
          savedTrip.updatedAt,
        );
      });

      it('names the stops past the last day of a shorter trip, and only those (F-042-T01, T03)', async () => {
        const { root, text, setDates } = await openDates(fullPlans);
        expect(root.querySelector('#dates-warning')!.closest('[role="status"]')).not.toBeNull();
        expect(text('dates-warning')).toBe('');
        expect(text('save-warning')).toBeUndefined();

        await setDates('2027-01-02', '2027-01-02');
        expect(text('dates-warning')).toBe(
          '2 stops are past the last day: Harbour, Ridge View (Plan 2). Saving removes them from the trip. To keep them, choose a later end date.',
        );
        expect(text('save-warning')).toBe(text('dates-warning'));
        expect(root.querySelector('button[type="submit"]')!.getAttribute('aria-describedby')).toBe(
          'save-warning',
        );

        await setDates('2027-01-02', '2026-12-03');
        expect([text('dates-note'), text('dates-warning')]).toEqual(['', '']);
        await setDates('2026-12-02', '2026-12-03');
        expect([text('dates-note'), text('dates-warning')]).toEqual(['', '']);
      });

      it('moves nothing when only the end changes (F-042-T03)', async () => {
        const { text, setDates, stopsByDay } = await openDates(tripWithStops);
        await setDates('2026-12-02', '2026-12-04');
        expect(text('dates-note')).toBe('');
        expect(stopsByDay()).toEqual([
          ['2026-12-02', ['Harbour', 'Ridge View']],
          ['2026-12-03', []],
          ['2026-12-04', []],
        ]);
      });

      it('keeps the stops past the last day in the form when another stop is added (F-042-T01)', async () => {
        const trip = {
          ...savedTrip,
          days: [
            { date: '2026-12-02', stops: [] },
            { date: '2026-12-03', stops: [ridge.id] },
          ],
        };
        const { fixture, root, text, setDates, stopsByDay } = await openDates(trip);
        await setDates('2026-12-10', '2026-12-10');
        expect(text('dates-warning')).toMatch(/^1 stop is past the last day: Ridge View\. /);

        root.querySelector<HTMLButtonElement>('#place-candidates button')!.click();
        await fixture.whenStable();
        expect(text('dates-warning')).toMatch(/^1 stop is/);

        await setDates('2026-12-02', '2026-12-03');
        expect(text('dates-warning')).toBe('');
        expect(stopsByDay()).toEqual([
          ['2026-12-02', ['Harbour']],
          ['2026-12-03', ['Ridge View']],
        ]);
      });

      it('moves the day to add to, the ticked days and the what-if order too (F-042-T03)', async () => {
        const { fixture, root, setDates } = await openDates(tripWithStops);
        setSelect(root, 'stop-date', '2026-12-03');
        root.querySelectorAll<HTMLInputElement>('.shown-day input')[1]!.click();
        const button = (name: string) =>
          [...root.querySelectorAll<HTMLButtonElement>('button')].find(
            (candidate) => candidate.textContent!.trim() === name,
          )!;
        button('Try another order or fewer stops').click();
        await fixture.whenStable();
        root.querySelector<HTMLButtonElement>('.what-if-stop [data-move="1"]')!.click();
        await fixture.whenStable();

        await setDates('2026-12-09', '2026-12-10');
        expect(root.querySelector<HTMLSelectElement>('#stop-date')!.value).toBe('2026-12-10');
        expect(
          [...root.querySelectorAll<HTMLInputElement>('.shown-day input')].map((i) => i.checked),
        ).toEqual([false, true]);
        expect(root.querySelector('.what-if-day')!.getAttribute('data-day')).toBe('2026-12-09');
        expect(
          [...root.querySelectorAll('.what-if-stop')].map((stop) =>
            stop.textContent!.includes('Ridge View'),
          ),
        ).toEqual([true, false]);
      });

      it('shows a plan switched to after the dates changed on the new days (F-042-T03)', async () => {
        tripsApi.setActiveVariant.mockReturnValueOnce(
          of({
            ...fullPlans,
            days: fullPlans.variants[1]!.days,
            activeVariantId: 'variant-2',
          }),
        );
        const { fixture, root, setDates, stopsByDay } = await openDates(fullPlans);
        await setDates('2026-12-09', '2026-12-10');
        root.querySelectorAll<HTMLButtonElement>('[role="tab"]')[1]!.click();
        await nextTurn();
        await fixture.whenStable();
        expect(stopsByDay()).toEqual([
          ['2026-12-09', ['Ridge View']],
          ['2026-12-10', ['Harbour', 'Ridge View']],
        ]);
      });

      it('moves the stops of a trip that is not saved yet, and names one past its end (F-042-T01, T03)', async () => {
        const { fixture, root, text, setDates, stopsByDay } = await openDates(savedTrip);
        root.querySelector<HTMLButtonElement>('.form-actions .secondary')!.click();
        await fixture.whenStable();
        root.querySelector<HTMLButtonElement>('#add-trip')!.click();
        await fixture.whenStable();
        await setDates('2026-12-02', '2026-12-03');
        setSelect(root, 'stop-date', '2026-12-03');
        root.querySelector<HTMLButtonElement>('#place-candidates button')!.click();
        await setDates('2026-12-05', '2026-12-06');
        expect(stopsByDay()).toEqual([
          ['2026-12-05', []],
          ['2026-12-06', ['Harbour']],
        ]);
        await setDates('2026-12-05', '2026-12-05');
        expect(text('dates-warning')).toBe(
          '1 stop is past the last day: Harbour. Saving removes it from the trip. To keep it, choose a later end date.',
        );
      });
    });

    it('asks once for a leg two plans share, and again after it failed (B-008)', async () => {
      const shared = {
        ...twoPlans,
        variants: twoPlans.variants.map((variant) => ({ ...variant, days: twoPlans.days })),
      };
      mapsApi.route.mockImplementation(() => throwError(() => new Error('quota')));
      const { fixture, root } = await openEditor(shared);
      // Harbour Base → Harbour and Harbour → Harbour Base, in both plans.
      expect(mapsApi.route).toHaveBeenCalledTimes(2);

      [...root.querySelectorAll<HTMLButtonElement>('#trip-form button')]
        .find((button) => button.textContent?.trim() === 'Cancel')!
        .click();
      await fixture.whenStable();
      root.querySelector<HTMLButtonElement>('.edit-trip')!.click();
      await fixture.whenStable();
      await nextTurn();
      expect(mapsApi.route).toHaveBeenCalledTimes(4);
    });

    it('shows the whole-trip totals of each plan side by side', async () => {
      const { fixture, root } = await openEditor(twoPlans);
      await nextTurn();
      await fixture.whenStable();

      const rows = [...root.querySelectorAll('#variant-comparison tbody tr')].map((row) =>
        [...row.querySelectorAll('th, td')].map((cell) => cell.textContent?.trim()),
      );
      // Plan 1: Harbour Base → Harbour → Harbour Base; Plan 2 has no stops, so home to home is 0.
      expect(rows).toEqual([
        ['Plan 1', '25 km', '2 h 30 min', '0 min', '2 h 30 min'],
        ['Plan 2', '0 km', '0 min', '0 min', '0 min'],
      ]);
    });
  });

  describe('what-if (F-005-T02)', () => {
    const located = { ...ridge, location: { lat: 45.6, lng: 12.5 } };

    const openEditor = async () => {
      mapsApi.route.mockImplementation((request: { from: MapPoint; to: MapPoint }) =>
        of({
          provider: 'test',
          profile: 'driving-car',
          from: request.from,
          to: request.to,
          distanceMetres: 10_000,
          travelMinutes: 15,
          geometry: [request.from, request.to],
        } as RouteResult),
      );
      mapsApi.matrix.mockImplementation((request: { points: MapPoint[] }) =>
        of({
          provider: 'test',
          profile: 'driving-car',
          points: request.points,
          cells: request.points.flatMap((_, fromIndex) =>
            request.points.map((__, toIndex) => ({
              fromIndex,
              toIndex,
              distanceMetres: 10_000,
              travelMinutes: 15,
            })),
          ),
        }),
      );
      placesApi.list.mockReturnValue(of([harbour, located]));
      tripsApi.list.mockReturnValue(of([tripWithStops]));
      const fixture = TestBed.createComponent(TripsPage);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      root.querySelector<HTMLButtonElement>('.edit-trip')!.click();
      await settle(fixture);
      root.querySelector<HTMLButtonElement>('#start-what-if')!.click();
      await settle(fixture);
      return { fixture, root };
    };
    const settle = async (fixture: { whenStable: () => Promise<unknown> }) => {
      await fixture.whenStable();
      await nextTurn();
      await fixture.whenStable();
    };
    const rows = (root: HTMLElement) =>
      [...root.querySelectorAll('#what-if-comparison tbody tr')].map((row) =>
        [...row.children].map((cell) => cell.textContent!.trim()).join(' | '),
      );
    const stops = (root: HTMLElement) =>
      [...root.querySelectorAll('.trip-stop')].map((stop) => stop.getAttribute('data-stop-id'));

    it('compares a scratch copy with fewer stops against the plan, fetching only the new leg', async () => {
      const { fixture, root } = await openEditor();
      expect(mapsApi.route).toHaveBeenCalledTimes(3);
      expect(rows(root)).toEqual([
        'This plan | 30 km | 45 min | 0 min | 45 min',
        'What-if | 30 km | 45 min | 0 min | 45 min',
      ]);

      expect(mapsApi.matrix).not.toHaveBeenCalled();
      mapsApi.route.mockClear();
      root.querySelector<HTMLInputElement>('.what-if-stop input')!.click();
      await settle(fixture);

      // Home -> Ridge View is the one leg the plan does not have: one matrix call, no route call.
      expect(mapsApi.route).not.toHaveBeenCalled();
      expect(mapsApi.matrix).toHaveBeenCalledTimes(1);
      expect(mapsApi.matrix.mock.calls[0]![0].points).toEqual([home.location, located.location]);
      expect(rows(root)).toEqual([
        'This plan | 30 km | 45 min | 0 min | 45 min',
        'What-if | 20 km | 30 min | 0 min | 30 min',
      ]);
      expect(stops(root)).toEqual([harbour.id, located.id]);
    });

    it('applies a new order to the editor without saving the trip', async () => {
      const { fixture, root } = await openEditor();
      root.querySelectorAll<HTMLButtonElement>('.what-if-stop .stop-actions button')[1]!.click();
      await settle(fixture);
      expect(stops(root)).toEqual([harbour.id, located.id]);

      root.querySelector<HTMLButtonElement>('#apply-what-if')!.click();
      await settle(fixture);

      expect(stops(root)).toEqual([located.id, harbour.id]);
      expect(root.querySelector('#what-if-comparison')).toBeNull();
      expect(root.querySelector('[role="status"]')?.textContent).toContain('What-if applied');
      expect(tripsApi.update).not.toHaveBeenCalled();
    });

    it('discards the scratch copy and leaves the plan as it was', async () => {
      const { fixture, root } = await openEditor();
      root.querySelector<HTMLInputElement>('.what-if-stop input')!.click();
      await settle(fixture);
      root.querySelector<HTMLButtonElement>('#discard-what-if')!.click();
      await settle(fixture);

      expect(stops(root)).toEqual([harbour.id, located.id]);
      expect(root.querySelector('#start-what-if')).not.toBeNull();
    });

    it('asks to start again when the stops change under the what-if', async () => {
      const { fixture, root } = await openEditor();
      root.querySelector<HTMLButtonElement>('.trip-stop .stop-actions button:last-child')!.click();
      await settle(fixture);

      expect(root.querySelector('#what-if-stale')).not.toBeNull();
      expect(root.querySelector('#apply-what-if')).toBeNull();
    });
  });
});
