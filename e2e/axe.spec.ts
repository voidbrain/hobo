import { expect, test, type Page } from '@playwright/test';
import { axeFindings } from './axe.ts';

/** Each main route, and the place form whose map adds Leaflet's controls. */
const VIEWS: { name: string; path: string; open?: (page: Page) => Promise<void> }[] = [
  { name: '/', path: '/' },
  { name: '/places', path: '/places' },
  { name: '/trips', path: '/trips' },
  {
    name: '/places with the place form and its map',
    path: '/places',
    open: async (page) => {
      await page.getByRole('button', { name: 'Add place' }).click();
      await expect(page.locator('.leaflet-control-attribution')).toBeVisible();
    },
  },
];
const SCHEMES = ['light', 'dark'] as const;

test('the axe pass fails on a seeded violation: an unlabeled input on a test-only page (F-017)', async ({
  page,
}) => {
  await page.setContent(
    '<!doctype html><html lang="en"><head><title>Fixture</title></head>' +
      '<body><main><h1>Fixture</h1><input type="text"></main></body></html>',
  );
  const { blocking } = await axeFindings(page);
  expect(blocking.some((finding) => finding.startsWith('label '))).toBe(true);
});

for (const scheme of SCHEMES) {
  for (const view of VIEWS) {
    test(`${view.name} passes axe in ${scheme} (F-017)`, async ({ page }) => {
      // Map tiles are not part of this test; keep it offline.
      await page.route(/tile\.openstreetmap\.org/, (r) => r.abort());
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(view.path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await view.open?.(page);
      const { blocking, moderate } = await axeFindings(page);
      if (moderate.length)
        console.log(`${view.name} (${scheme}) moderate axe findings:\n${moderate.join('\n')}`);
      expect(blocking).toEqual([]);
    });
  }
}
