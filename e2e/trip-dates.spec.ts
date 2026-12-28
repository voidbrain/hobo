import { expect, test } from '@playwright/test';
import { axeFindings } from './axe.ts';

const shots = process.env['HOBO_SHOT_DIR'];

/** F-042: the stops of every plan move with the start; the editor names those past a new end before Save. */
for (const [width, colorScheme] of [
  [1280, 'light'],
  [1280, 'dark'],
  [390, 'light'],
  [390, 'dark'],
] as const)
  test(`a trip moves with its stops, at ${width} px, ${colorScheme}`, async ({ page, request }) => {
    const name = `${width} ${colorScheme}`;
    await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme });
    const post = async (path: string, data: object) => (await request.post(path, { data })).json();
    const mill = await post('/api/places', { name: `Mill ${name}` });
    const pier = await post('/api/places', { name: `Pier ${name}` });
    const trip = await post('/api/trips', {
      name: `Loop ${name}`,
      startDate: '2026-08-01',
      endDate: '2026-08-02',
      days: [
        { date: '2026-08-01', stops: [mill.id] },
        { date: '2026-08-02', stops: [pier.id] },
      ],
    });
    await page.goto('/trips');
    await page.getByRole('button', { name: `Edit Loop ${name}` }).click();
    await page.getByRole('button', { name: 'Copy this plan' }).click();
    await expect(page.getByRole('tab')).toHaveCount(2);

    // Moved and shorter: the second day of each plan is past the end.
    await page.locator('#trip-end').fill('2026-09-01');
    await page.locator('#trip-start').fill('2026-09-01');
    const note = page.locator('#dates-note');
    const warning = page.locator('#dates-warning');
    await expect(note).toHaveText(
      'All stops move with the start date, 31 days later: day 1 stays day 1, in every plan.',
    );
    await expect(warning).toContainText(
      `2 stops are past the last day: Pier ${name} (Plan 1); Pier`,
    );
    await expect(note).toBeInViewport();
    await expect(warning).toBeInViewport();
    if (shots) await page.screenshot({ path: `${shots}/${name.replace(' ', '-')}-dates.png` });
    const save = page.getByRole('button', { name: 'Save trip' });
    await save.scrollIntoViewIfNeeded();
    await expect(page.locator('#save-warning')).toBeInViewport();
    await expect(save).toHaveAccessibleDescription(/^2 stops/);
    if (shots) await page.screenshot({ path: `${shots}/${name.replace(' ', '-')}-save.png` });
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

    // A later end keeps them all; the day added is empty.
    await page.locator('#trip-end').fill('2026-09-03');
    await expect(warning).toBeEmpty();
    await save.click();
    await expect(page.getByText('Trip saved.')).toBeVisible();
    const saved = await (await request.get(`/api/trips/${trip.id}`)).json();
    expect(saved.variants).toHaveLength(2);
    for (const variant of saved.variants)
      expect(variant.days).toEqual([
        { date: '2026-09-01', stops: [mill.id] },
        { date: '2026-09-02', stops: [pier.id] },
        { date: '2026-09-03', stops: [] },
      ]);
  });
