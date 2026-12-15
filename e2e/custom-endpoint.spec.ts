import { expect, test } from '@playwright/test';

/**
 * B-006: a trip whose start and end are custom points with a location (written through /api/trips, matching
 * neither home nor a saved place) keeps those points in the editor's legs, after Save in the store, and so in
 * MCP trip_totals: the app and trip_totals count the same legs.
 */
test('a custom start and end with a location stay in the editor legs, the saved trip and trip_totals (B-006)', async ({
  page,
  request,
}) => {
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
  // A recorded-style answer for every leg in the app: routing is not part of this test.
  await page.route('**/api/maps/route', (route) =>
    route.fulfill({
      json: {
        provider: 'osrm',
        profile: 'driving-car',
        from: { lat: 0, lng: 0 },
        to: { lat: 0, lng: 0 },
        distanceMetres: 10_000,
        travelMinutes: 10,
        geometry: [],
      },
    }),
  );
  const cove = await (
    await request.post('/api/places', {
      data: { name: 'Quiet Cove', location: { lat: 45.5, lng: 12.4 } },
    })
  ).json();
  const mill = await (
    await request.post('/api/places', {
      data: { name: 'Old Mill', location: { lat: 45.6, lng: 12.5 } },
    })
  ).json();
  const base = { name: 'Harbour Base', location: { lat: 45.4, lng: 12.3 } };
  const camp = { name: 'Ridge Camp', location: { lat: 45.7, lng: 12.6 } };
  const trip = await (
    await request.post('/api/trips', {
      data: {
        name: 'Custom Ends',
        startDate: '2026-12-02',
        endDate: '2026-12-02',
        from: base,
        to: camp,
      },
    })
  ).json();
  await request.patch(`/api/trips/${trip.id}`, {
    data: { days: [{ date: '2026-12-02', stops: [cove.id, mill.id] }] },
  });

  await page.goto('/trips');
  await page.getByRole('button', { name: 'Edit Custom Ends' }).click();
  await expect(page.locator('.day-legs li')).toHaveText([
    'Harbour Base to Quiet Cove: 10 km, 10 min',
    'Quiet Cove to Old Mill: 10 km, 10 min',
    'Old Mill to Ridge Camp: 10 km, 10 min',
  ]);
  await expect(page.locator('#summary-totals')).toContainText('30 km');
  await page.getByRole('button', { name: 'Save trip' }).click();
  await expect(page.getByText('Trip saved.')).toBeVisible();

  const saved = await (await request.get(`/api/trips/${trip.id}`)).json();
  expect(saved.from).toMatchObject(base);
  expect(saved.to).toMatchObject(camp);

  // The e2e service has no routing base URL, so trip_totals cannot route a leg: every leg it walks is
  // missing, which counts the legs it sees. The app showed three.
  const reply = await (
    await request.post(`http://127.0.0.1:${process.env['HOBO_E2E_API_PORT']}/mcp`, {
      data: {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'trip_totals', arguments: { trip: trip.id } },
      },
    })
  ).json();
  const totals = JSON.parse(reply.result.content[0].text);
  expect(totals.total).toMatchObject({ distanceMetres: 0, missingLegs: 3 });
});
