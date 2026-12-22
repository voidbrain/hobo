import { expect, test } from '@playwright/test';

/** B-013: across page and server, Save keeps what changed elsewhere after the place form was opened. */
test('saving a place keeps a category and tag changed elsewhere meanwhile (B-013)', async ({
  page,
  request,
}) => {
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
  const place = await (
    await request.post('/api/places', {
      data: {
        name: 'Fern Hollow',
        category: 'Woods',
        tags: ['shade'],
        location: { lat: 45.5, lng: 12.4 },
      },
    })
  ).json();
  await page.goto('/places');
  await page.getByRole('button', { name: 'Edit Fern Hollow' }).click();
  await request.patch(`/api/places/${place.id}`, { data: { category: 'Forest', tags: ['cool'] } });
  await page.locator('#place-notes').fill('Bring a torch');
  await page.getByRole('button', { name: 'Save place' }).click();
  await expect(page.getByText('Fern Hollow was saved.')).toBeVisible();

  const saved = await (await request.get(`/api/places/${place.id}`)).json();
  expect(saved).toMatchObject({
    name: 'Fern Hollow',
    category: 'Forest',
    tags: ['cool'],
    location: { lat: 45.5, lng: 12.4 },
    notes: 'Bring a torch',
  });
});

/** B-020: the same field changed on both sides: neither text is lost in silence. */
test('saving a place is refused when its notes were changed elsewhere meanwhile (B-020)', async ({
  page,
  request,
}) => {
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
  const place = await (
    await request.post('/api/places', { data: { name: 'Stale Hollow', notes: 'Old' } })
  ).json();
  await page.goto('/places');
  await page.getByRole('button', { name: 'Edit Stale Hollow' }).click();
  await page.locator('#place-notes').fill('Typed here');
  await request.patch(`/api/places/${place.id}`, { data: { notes: 'Typed elsewhere' } });
  await page.getByRole('button', { name: 'Save place' }).click();
  await expect(page.getByRole('alert')).toContainText('Nothing was saved');
  await expect(page.getByRole('alert')).toBeInViewport();
  await expect(page.locator('#place-notes')).toHaveValue('Typed here');
  const saved = await (await request.get(`/api/places/${place.id}`)).json();
  expect(saved.notes).toBe('Typed elsewhere');

  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Edit Stale Hollow' }).click();
  await expect(page.locator('#place-notes')).toHaveValue('Typed elsewhere');
});
