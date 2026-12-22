import { expect, test } from '@playwright/test';

test('the start page leads to what is saved (B-014)', async ({ page, request }) => {
  const saved = await request.post('/api/places', { data: { name: 'Start Page Pier' } });
  expect(saved.ok()).toBe(true);
  await page.goto('/');
  const places = page.getByRole('main').getByRole('link', { name: /^\d+ places?$/ });
  await expect(places).toBeVisible();
  await expect(page.getByText('Nothing here yet')).toHaveCount(0);
  await places.click();
  await expect(page).toHaveURL(/\/places$/);
  await expect(page.getByText('Start Page Pier').first()).toBeVisible();
});
