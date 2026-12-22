import { expect, test } from '@playwright/test';

/** F-003-T05: a saved place becomes home, new trips start there, and removing it leaves saved trips alone. */
test('Use as home reaches the trip editor, and removing it keeps saved trips', async ({
  page,
  request,
}) => {
  const place = async (name: string, lat: number) =>
    (await request.post('/api/places', { data: { name, location: { lat, lng: 12.3 } } })).json();
  const mill = await place('Home Mill', 45.4);
  await place('Home Quay', 45.6);
  await page.goto('/places');
  const use = page.getByRole('button', { name: 'Use as home: Home Mill' });
  await use.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status').first()).toContainText('Home Mill is now home.');
  await expect(page.getByRole('button', { name: 'Remove as home: Home Mill' })).toBeFocused();

  await page.goto('/trips');
  await page.getByRole('button', { name: 'Add trip' }).click();
  await expect(page.locator('#from-choice option:checked')).toHaveText('Home (Home Mill)');
  await page.getByLabel('Name', { exact: true }).fill('Home Loop');
  await page.getByLabel('Start date').fill('2026-12-02');
  await page.getByLabel('End date').fill('2026-12-02');
  await page.getByRole('button', { name: 'Save trip' }).click();
  await expect(page.getByRole('status')).toHaveText('Trip saved.');

  await page.goto('/places');
  await page.getByRole('button', { name: 'Remove as home: Home Mill' }).click();
  await expect(page.getByRole('status').first()).toContainText('Saved trips stay as they are.');
  await expect(page.locator('.home-tag')).toHaveCount(0);
  const trips = (await (await request.get('/api/trips')).json()) as {
    name: string;
    from: object;
  }[];
  expect(trips.find((trip) => trip.name === 'Home Loop')?.from).toEqual({
    name: 'Home Mill',
    location: mill.location,
    placeId: mill.id,
  });
  await page.goto('/trips');
  await page.getByRole('button', { name: 'Edit Home Loop' }).click();
  await expect(page.locator('#from-choice option:checked')).toHaveText('Home Mill');
});
