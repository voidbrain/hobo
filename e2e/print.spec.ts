import { expect, test } from '@playwright/test';

const shots = process.env['HOBO_SHOT_DIR'];

test('the printed itinerary shows days, stops, legs and totals, and no editing controls (F-008-T02)', async ({
  page,
  request,
}) => {
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
  // A recorded-style answer for every leg: routing is not part of this test.
  await page.route('**/api/maps/route', (route) =>
    route.fulfill({
      json: {
        provider: 'osrm',
        profile: 'driving-car',
        from: { lat: 0, lng: 0 },
        to: { lat: 0, lng: 0 },
        distanceMetres: 12_500,
        travelMinutes: 20,
        geometry: [],
      },
    }),
  );
  const harbour = await (
    await request.post('/api/places', {
      data: {
        name: 'Harbour',
        location: { lat: 45.5, lng: 12.4 },
        timeSpent: '2h',
        privateNotes: 'Spare key under the blue pot',
      },
    })
  ).json();
  const start = await (
    await request.post('/api/places', {
      data: { name: 'Start Point', location: { lat: 45.4, lng: 12.3 } },
    })
  ).json();
  const ridge = await (
    await request.post('/api/places', {
      data: { name: 'Ridge View', location: { lat: 45.6, lng: 12.5 } },
    })
  ).json();
  const trip = await (
    await request.post('/api/trips', {
      data: {
        name: 'Print Loop',
        startDate: '2026-12-02',
        endDate: '2026-12-03',
        from: { name: start.name, location: start.location, placeId: start.id },
        to: null,
      },
    })
  ).json();
  await request.patch(`/api/trips/${trip.id}`, {
    data: {
      days: [
        { date: '2026-12-02', stops: [harbour.id] },
        { date: '2026-12-03', stops: [ridge.id] },
      ],
    },
  });

  await page.goto('/trips');
  await page.getByRole('button', { name: 'Edit Print Loop' }).click();
  await expect(page.locator('.day-legs li').first()).toContainText('12.5 km');
  await page.emulateMedia({ media: 'print' });

  await expect(page.getByRole('heading', { name: 'Print Loop' })).toBeVisible();
  await expect(page.getByText('Start: Start Point · End: not set')).toBeVisible();
  await expect(page.locator('.trip-stop > span')).toHaveText(['Harbour', 'Ridge View']);
  await expect(page.locator('.day-legs li')).toHaveText([
    'Start Point to Harbour: 12.5 km, 20 min',
    'Harbour to Ridge View: 12.5 km, 20 min',
  ]);
  await expect(page.locator('#summary-totals')).toContainText('25 km');
  for (const hidden of [
    'bx-app-header',
    '.stop-picker',
    '.stop-actions',
    '.form-actions',
    'hobo-map-view',
    '#trip-name',
  ]) {
    await expect(page.locator(hidden).first()).toBeHidden();
  }
  // F-008-T07: a place's private notes are never printed.
  await expect(page.locator('body')).not.toContainText('Spare key');
  if (shots) {
    await page.pdf({ path: `${shots}/trip-itinerary.pdf`, format: 'A4' });
    await page.screenshot({ path: `${shots}/trip-itinerary-print.png`, fullPage: true });
  }
});
