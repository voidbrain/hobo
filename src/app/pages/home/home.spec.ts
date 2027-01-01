import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, of, throwError, type Observable } from 'rxjs';
import type { Place } from '../../core/place';
import type { Trip } from '../../core/trip';
import { BackupApi, type BackupStatus } from '../../data/backup-api';
import { PlacesApi } from '../../data/places-api';
import { TripsApi } from '../../data/trips-api';
import { Home } from './home';

describe('Home (B-014)', () => {
  async function show(
    places: Observable<unknown[]>,
    trips: Observable<unknown[]>,
    backup: Observable<BackupStatus | null> = of(null),
  ) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: BackupApi, useValue: { status: () => backup } },
        { provide: PlacesApi, useValue: { list: () => places as Observable<Place[]> } },
        { provide: TripsApi, useValue: { list: () => trips as Observable<Trip[]> } },
      ],
    });
    const fixture = TestBed.createComponent(Home);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    return {
      text: page.textContent ?? '',
      links: Array.from(page.querySelectorAll('a')).map((a) => [
        a.textContent?.trim(),
        a.getAttribute('href'),
      ]),
      alert: page.querySelector('[role="alert"]')?.textContent?.trim(),
    };
  }

  it('leads to the saved places and trips, with their numbers', async () => {
    const { text, links } = await show(of([{}, {}]), of([{}]));
    expect(links).toEqual([
      ['2 places', '/places'],
      ['1 trip', '/trips'],
    ]);
    expect(text).not.toContain('Nothing here yet');
  });

  it('says there is nothing yet only without places and trips', async () => {
    const { text, links } = await show(of([]), of([]));
    expect(text).toContain('Nothing here yet');
    expect(links).toEqual([['Add your first place', '/places']]);
  });

  it('does not say there is nothing while it loads or when loading fails', async () => {
    expect((await show(NEVER, of([]))).text).not.toContain('Nothing here yet');
    TestBed.resetTestingModule();
    const failed = await show(
      throwError(() => new Error('offline')),
      of([]),
    );
    expect(failed.text).not.toContain('Nothing here yet');
    expect(failed.alert).toBe(
      'Could not load your places and trips. Check that the Hobo server is running, then reload.',
    );
  });

  it('shows the last copy in the iCloud Drive folder, or the warning (F-019-T04)', async () => {
    const good = await show(
      of([{}]),
      of([]),
      of({ lastCopy: '2026-12-21T12:00:00.000Z', warning: null }),
    );
    expect(good.text).toMatch(/Last copy in the iCloud Drive folder: .*21.*2026/);
    expect(good.alert).toBeUndefined();
    TestBed.resetTestingModule();
    const old = await show(of([{}]), of([]), of({ lastCopy: null, warning: 'No copy: why.' }));
    expect(old.alert).toBe('No copy: why.');
    TestBed.resetTestingModule();
    expect((await show(of([{}]), of([]))).text).not.toContain('iCloud Drive');
  });
});
