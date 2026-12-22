import { expect, test } from '@playwright/test';

/** B-007: after the home place moves, the editor routes a trip that starts and ends there from the new location. */
test('a trip from home is routed from where the home place is now (B-007)', async ({
  page,
  request,
}) => {
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
  const legs: unknown[] = [];
  await page.route('**/api/maps/route', (route) => {
    const { from, to } = route.request().postDataJSON();
    legs.push([from, to]);
    return route.fulfill({
      json: {
        provider: 'osrm',
        profile: 'driving-car',
        from,
        to,
        distanceMetres: 1000,
        travelMinutes: 1,
        geometry: [],
      },
    });
  });
  const place = async (name: string, location: object) =>
    (await request.post('/api/places', { data: { name, location } })).json();
  const stop = { lat: 45.6, lng: 12.5 };
  const moved = { lat: 45.9, lng: 12.8 };
  const lodge = await place('Moved Lodge', { lat: 45.4, lng: 12.3 });
  const mill = await place('Moved Mill', stop);
  const home = { name: lodge.name, location: lodge.location, placeId: lodge.id };
  await request.patch('/api/settings', { data: { home } });
  await request.post('/api/trips', {
    data: {
      name: 'Lodge Loop',
      startDate: '2026-12-02',
      endDate: '2026-12-02',
      days: [{ date: '2026-12-02', stops: [mill.id] }],
    },
  });
  await request.patch(`/api/places/${lodge.id}`, { data: { location: moved } });

  await page.goto('/trips');
  await page.getByRole('button', { name: 'Edit Lodge Loop' }).click();
  await expect(page.locator('#summary-totals')).toContainText('2 km');
  expect(legs).toEqual([
    [moved, stop],
    [stop, moved],
  ]);
  await request.patch('/api/settings', { data: { home: null } });
});
