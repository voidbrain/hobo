import { expect, test } from '@playwright/test';
import { axeFindings } from './axe.ts';

const shots = process.env['HOBO_SHOT_DIR'];

/** F-042-T01: new dates remove the stops of the old ones, in every plan; the editor says so before Save. */
for (const [name, width, colorScheme] of [
  ['desktop', 1280, 'light'],
  ['phone', 390, 'dark'],
] as const)
  test(`the editor says which stops new dates remove, at ${width} px`, async ({
    page,
    request,
  }) => {
    await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme });
    const post = async (path: string, data: object) => (await request.post(path, { data })).json();
    const place = await post('/api/places', { name: `Date Mill ${name}` });
    const trip = await post('/api/trips', {
      name: `Date Loop ${name}`,
      startDate: '2026-08-01',
      endDate: '2026-08-02',
      days: [
        { date: '2026-08-01', stops: [place.id] },
        { date: '2026-08-02', stops: [place.id] },
      ],
    });
    await page.goto('/trips');
    await page.getByRole('button', { name: `Edit Date Loop ${name}` }).click();
    await page.getByRole('button', { name: 'Copy this plan' }).click();
    await expect(page.getByRole('tab')).toHaveCount(2);

    await page.locator('#trip-end').fill('2026-09-02');
    await page.locator('#trip-start').fill('2026-09-01');
    const warning = page.locator('#dates-warning');
    await expect(warning).toContainText('4 stops (2 in Plan 1, 2 in');
    await expect(warning).toBeInViewport();
    if (shots) await page.screenshot({ path: `${shots}/${name}-dates.png` });
    const save = page.getByRole('button', { name: 'Save trip' });
    await save.scrollIntoViewIfNeeded();
    await expect(page.locator('#save-warning')).toBeInViewport();
    await expect(save).toHaveAccessibleDescription(/^4 stops/);
    if (shots) await page.screenshot({ path: `${shots}/${name}-save.png` });
    // Two plans: the table that compares them fits, and pushes no part out of the form.
    const right = async (selector: string) => {
      const box = (await page.locator(selector).boundingBox())!;
      return box.x + box.width;
    };
    expect(await right('#trip-summary')).toBeLessThan(await right('#trip-form'));
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
    expect((await axeFindings(page)).blocking).toEqual([]);

    // Nothing is gone yet: the old dates bring the stops back.
    await page.locator('#trip-start').fill('2026-08-01');
    await page.locator('#trip-end').fill('2026-08-02');
    await expect(warning).toBeEmpty();
    await save.click();
    await expect(page.getByText('Trip saved.')).toBeVisible();
    const saved = await (await request.get(`/api/trips/${trip.id}`)).json();
    expect(saved.days.map((day: { stops: string[] }) => day.stops.length)).toEqual([1, 1]);
  });
