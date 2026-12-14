import { deflateSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

// A synthetic 1x1 PNG built in memory: neutral test data, no file in git.
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) {
    c ^= byte;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.from([0x00, 0x20, 0x80, 0x80]))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

test.beforeEach(async ({ page }) => {
  // Map tiles are not part of this test; keep it offline.
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
});

test('adds photos to a place, shows them after a reload and removes one (B-003)', async ({
  page,
}) => {
  await page.goto('/places');
  await page.getByRole('button', { name: 'Add place' }).click();
  await expect(page.getByText('Save the place to add photos.')).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('Quiet Bay');
  await page.getByRole('button', { name: 'Save place' }).click();

  await page.getByRole('button', { name: 'Edit Quiet Bay' }).click();
  await page.getByLabel('Add photos').setInputFiles([
    { name: 'one.png', mimeType: 'image/png', buffer: png() },
    { name: 'two.png', mimeType: 'image/png', buffer: png() },
  ]);
  const photos = page.getByRole('img', { name: /^Quiet Bay photo/ });
  await expect(photos).toHaveCount(2);
  // Seen, not only listed: the browser loaded and decoded each picture.
  for (const photo of await photos.all()) {
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1);
  }

  await page.reload();
  await page.getByRole('button', { name: 'Edit Quiet Bay' }).click();
  await expect(photos).toHaveCount(2);
  await page.getByRole('button', { name: 'Remove photo 1 of Quiet Bay' }).click();
  await expect(photos).toHaveCount(1);
  await page.reload();
  await page.getByRole('button', { name: 'Edit Quiet Bay' }).click();
  await expect(photos).toHaveCount(1);
});
