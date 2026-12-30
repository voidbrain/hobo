import { expect, test } from '@playwright/test';

const shots = process.env['HOBO_SHOT_DIR'];

test.beforeEach(async ({ page }) => {
  // Map tiles are not part of this test; keep it offline.
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
});

test('the header links to Places and Trips have a gap between them (B-004)', async ({ page }) => {
  await page.goto('/trips');
  // The page's own link turns bold once the route is known, and moves the other: both are measured at once, after that.
  await expect(page.getByRole('link', { name: 'Trips' })).toHaveAttribute('aria-current', 'page');
  const gap = await page.getByRole('navigation').evaluate((nav) => {
    const [places, trips] = [...nav.querySelectorAll('a')].map((a) => a.getBoundingClientRect());
    return trips!.left - places!.right;
  });
  expect(gap).toBeGreaterThanOrEqual(8);
  if (shots)
    await page.screenshot({ path: `${shots}/${process.env['HOBO_SHOT_NAME'] ?? 'x'}-header.png` });
});

test('the trip summary is one column, with no empty band above its totals (B-005)', async ({
  page,
  request,
}) => {
  const place = await (
    await request.post('/api/places', {
      data: { name: 'Harbour', location: { lat: 45.5, lng: 12.4 } },
    })
  ).json();
  const trip = await (
    await request.post('/api/trips', {
      data: { name: 'Coast Loop', startDate: '2026-12-02', endDate: '2026-12-03' },
    })
  ).json();
  await request.patch(`/api/trips/${trip.id}`, {
    data: {
      days: [
        { date: '2026-12-02', stops: [place.id] },
        { date: '2026-12-03', stops: [] },
      ],
    },
  });

  await page.goto('/trips');
  await page.getByRole('button', { name: 'Edit Coast Loop' }).click();
  const summary = page.locator('#trip-summary');
  await expect(summary).toBeVisible();
  await summary.scrollIntoViewIfNeeded();
  // One column: the days box and the map do not sit beside the heading and totals, which would leave the
  // totals' column empty above them while the row grows to the height of the map.
  const lefts = await summary
    .locator('> h3, > fieldset, > #summary-totals, > hobo-map-view')
    .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));
  expect(lefts).toHaveLength(4);
  // A fieldset has a 2px default margin; a second column starts hundreds of pixels to the right.
  expect(Math.max(...lefts) - Math.min(...lefts)).toBeLessThanOrEqual(4);
  if (shots)
    await summary.screenshot({
      path: `${shots}/${process.env['HOBO_SHOT_NAME'] ?? 'x'}-summary.png`,
    });
  if (shots)
    await page.screenshot({
      path: `${shots}/${process.env['HOBO_SHOT_NAME'] ?? 'x'}-editor.png`,
      fullPage: true,
    });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the header taken from Bricks has Hobo's colours, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/trips');
    const bar = page.locator('bx-app-header header');
    const colours = await bar.evaluate((el) => {
      const own = document.body.appendChild(document.createElement('div'));
      own.style.cssText = 'background: var(--color-surface); color: var(--color-accent)';
      const mine = getComputedStyle(own);
      const brand = getComputedStyle(el.querySelector('a')!);
      const out = [
        getComputedStyle(el).backgroundColor,
        brand.color,
        mine.backgroundColor,
        mine.color,
      ];
      own.remove();
      return out;
    });
    expect(colours.slice(0, 2)).toEqual(colours.slice(2));
    if (shots) await page.screenshot({ path: `${shots}/hobo-header-${colorScheme}.png` });
  });
}
