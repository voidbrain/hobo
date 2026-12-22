import { expect, test } from '@playwright/test';

/** B-020: across page, server and MCP, Save never drops a stop that was added while the editor was open. */
test('saving a trip is refused after NERV added a stop, and the typed name stays', async ({
  page,
  request,
}) => {
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
  const post = async (path: string, data: object) => (await request.post(path, { data })).json();
  const place = await post('/api/places', { name: 'Stale Mill', location: { lat: 45, lng: 12 } });
  const trip = await post('/api/trips', {
    name: 'Stale Loop',
    startDate: '2026-12-02',
    endDate: '2026-12-02',
  });
  await page.goto('/trips');
  await page.getByRole('button', { name: 'Edit Stale Loop' }).click();
  await page.locator('#trip-name').fill('Typed name');

  await post(`http://127.0.0.1:${process.env['HOBO_E2E_API_PORT']}/mcp`, {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: 'hobo_add_place_to_trip',
      arguments: { tripId: trip.id, placeId: place.id, requestId: 'stale-1' },
    },
  });
  const read = async () => (await request.get(`/api/trips/${trip.id}`)).json();
  expect((await read()).days[0].stops).toEqual([place.id]);

  await page.getByRole('button', { name: 'Save trip' }).click();
  await expect(page.getByRole('alert')).toContainText('Nothing was saved');
  await expect(page.getByRole('alert')).toBeInViewport();
  await expect(page.locator('#trip-name')).toHaveValue('Typed name');
  expect(await read()).toMatchObject({ name: 'Stale Loop', days: [{ stops: [place.id] }] });

  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Edit Stale Loop' }).click();
  await page.locator('#trip-name').fill('Typed name');
  await page.getByRole('button', { name: 'Save trip' }).click();
  await expect(page.getByText('Trip saved.')).toBeVisible();
  expect(await read()).toMatchObject({ name: 'Typed name', days: [{ stops: [place.id] }] });
});
