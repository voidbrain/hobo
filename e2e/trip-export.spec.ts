import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

/** F-008-T08: a saved trip downloads as a GPX file, without home unless it is chosen. */
test('Export GPX downloads the trip, and home only when chosen', async ({ page, request }) => {
  const place = async (name: string, lat: number) =>
    (await request.post('/api/places', { data: { name, location: { lat, lng: 12.3 } } })).json();
  const mill = await place('Export Mill', 45.4);
  const quay = await place('Export Quay', 45.6);
  const home = { name: mill.name, location: mill.location, placeId: mill.id };
  await request.patch('/api/settings', { data: { home } });
  const created = await request.post('/api/trips', {
    data: {
      name: 'Export Loop',
      startDate: '2026-12-02',
      endDate: '2026-12-02',
      days: [{ date: '2026-12-02', stops: [quay.id] }],
    },
  });
  try {
    await page.goto('/trips');
    await page.getByRole('button', { name: 'Edit Export Loop' }).click();
    const save = async (press: () => Promise<void>) => {
      const [download] = await Promise.all([page.waitForEvent('download'), press()]);
      return {
        name: download.suggestedFilename(),
        text: await readFile(await download.path(), 'utf8'),
      };
    };
    const button = page.getByRole('button', { name: 'Export GPX' });
    await button.focus();
    const first = await save(() => page.keyboard.press('Enter'));
    expect(first.name).toBe('Export Loop.gpx');
    expect(first.text).toContain('<name>Export Quay</name>');
    expect(first.text).not.toMatch(/Export Mill|45\.4"/);
    await expect(button).toBeFocused();
    await expect(
      page.getByText('Export Loop.gpx was downloaded, with 1 point. Left out: home.'),
    ).toBeVisible();

    await page.getByLabel('Include home').check();
    await expect(page.locator('#export-status')).toBeEmpty();
    const second = await save(() => page.getByRole('button', { name: 'Export KML' }).click());
    expect(second.name).toBe('Export Loop.kml');
    expect(second.text).toContain('<name>Export Mill</name>');

    // Home chosen in another tab, after this page was opened: it does not slip into the file.
    await request.patch('/api/settings', { data: { home: null } });
    await page.reload();
    await page.getByRole('button', { name: 'Edit Export Loop' }).click();
    await expect(page.getByLabel('Include home')).toHaveCount(0);
    await request.patch('/api/settings', { data: { home } });
    const third = await save(() => page.getByRole('button', { name: 'Export GPX' }).click());
    expect(third.text).not.toMatch(/Export Mill|45\.4"/);
    await expect(page.getByLabel('Include home')).not.toBeChecked();

    // The trip renamed in another tab: the file is the trip as saved now (F-008-T11).
    await request.patch(`/api/trips/${(await created.json()).id}`, { data: { name: 'North' } });
    const fourth = await save(() => page.getByRole('button', { name: 'Export GPX' }).click());
    expect(fourth.name).toBe('North.gpx');
  } finally {
    await request.patch('/api/settings', { data: { home: null } });
  }
});
