import { expect, test } from '@playwright/test';
import { axeFindings } from './axe.ts';

const ROUTES = ['/', '/places', '/trips'];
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
  for (const route of ROUTES) {
    test(`${route} passes axe in ${scheme} (F-017)`, async ({ page }) => {
      // Map tiles are not part of this test; keep it offline.
      await page.route(/tile\.openstreetmap\.org/, (r) => r.abort());
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const { blocking, moderate } = await axeFindings(page);
      if (moderate.length)
        console.log(`${route} (${scheme}) moderate axe findings:\n${moderate.join('\n')}`);
      expect(blocking).toEqual([]);
    });
  }
}
