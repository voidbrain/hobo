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
