import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { Place } from '../src/app/core/place.ts';
import type { Trip } from '../src/app/core/trip.ts';
import { startServer, type RunningServer } from './app.ts';
import type { Share } from './store.ts';

// Invented places and a synthetic 1x1 PNG only.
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
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type), data])), 0);
  return Buffer.concat([len, Buffer.from(type), data, crc]);
}
/** A PNG that still carries an eXIf chunk with a fake GPS tag, as an old file on disk might. */
function pngWithGps(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('eXIf', Buffer.from('MM\x00*GPS-FAKE-COORDS-12.34,56.78', 'latin1')),
    chunk('IDAT', deflateSync(Buffer.from([0, 0x30, 0x60, 0x90]))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

describe('read-only share link (F-008-T04)', () => {
  let root: string;
  let dataDir: string;
  let server: RunningServer;
  let tripId: string;
  const owner = (path: string, init: RequestInit = {}) =>
    fetch(server.url + path, {
      ...init,
      headers: init.body ? { 'content-type': 'application/json' } : undefined,
    });
  const pub = (path: string, init: RequestInit = {}) => fetch(server.shareUrl + path, init);
  const makeShare = async (body: object = {}) =>
    (await (
      await owner(`/api/trips/${tripId}/shares`, { method: 'POST', body: JSON.stringify(body) })
    ).json()) as Share;

  beforeEach(async () => {
    root = mkdtempSync(join(tmpdir(), 'hobo-share-'));
    dataDir = join(root, 'data');
    server = await startServer({ host: '127.0.0.1', port: 0, sharePort: 0, dataDir });
    const place = (await (
      await owner('/api/places', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Lookout <Hill>',
          description: 'A view.',
          notes: 'Park <behind> the gate',
          privateNotes: 'Spare key under the blue pot',
          location: { lat: -33.86, lng: 151.21 },
        }),
      })
    ).json()) as Place;
    mkdirSync(join(dataDir, 'images'), { recursive: true });
    writeFileSync(join(dataDir, 'images', 'old.png'), pngWithGps());
    await owner(`/api/places/${place.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ images: ['old.png'] }),
    });
    const trip = (await (
      await owner('/api/trips', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Ridge Weekend',
          startDate: '2026-09-05',
          endDate: '2026-09-05',
          from: { name: 'Home Street 1', location: { lat: 45.4321, lng: 12.3456 }, placeId: null },
          to: { name: 'Home Street 1', location: { lat: 45.4321, lng: 12.3456 }, placeId: null },
        }),
      })
    ).json()) as Trip;
    tripId = trip.id;
    await owner(`/api/trips/${tripId}`, {
      method: 'PATCH',
      body: JSON.stringify({ days: [{ date: '2026-09-05', stops: [place.id] }] }),
    });
  });
  afterEach(async () => {
    await server.close();
    rmSync(root, { recursive: true, force: true });
  });

  it('shows the trip with escaped text and its notes, and no coordinates', async () => {
    const share = await makeShare();
    assert.ok(Buffer.from(share.token, 'base64url').length >= 16);
    const res = await pub(`/s/${share.token}`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Ridge Weekend/);
    assert.match(html, /Lookout &#60;Hill&#62;/);
    // Owner 2026-12-14: "hobo, public notes too" (F-008-T06).
    assert.match(html, /Park &#60;behind&#62; the gate/);
    assert.doesNotMatch(html, /33\.86|151\.21/);
    assert.doesNotMatch(html, /Home Street|45\.43|12\.34/, 'no start or end point');
    const head = await pub(`/s/${share.token}`, { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), '');
    assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
  });

  it('never shows the private notes of a place (F-008-T07)', async () => {
    const [place] = (await (await owner('/api/places')).json()) as Place[];
    assert.equal(place!.privateNotes, 'Spare key under the blue pot');
    const html = await (await pub(`/s/${(await makeShare()).token}`)).text();
    assert.match(html, /Park &#60;behind&#62; the gate/);
    assert.doesNotMatch(html, /Spare key|blue pot/);
  });

  it('shows the credit of a photo that has one, and nothing under one without (B-022)', async () => {
    const [place] = (await (await owner('/api/places')).json()) as Place[];
    const credit = async (requestId: string, attribution: object) => {
      const image = { base64: pngWithGps().toString('base64') };
      const res = await owner('/mcp', {
        method: 'POST',
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: {
            name: 'hobo_set_place_image',
            arguments: { placeId: place!.id, image, attribution, requestId },
          },
        }),
      });
      const { result } = (await res.json()) as {
        result: { isError?: boolean; content: { text: string }[] };
      };
      assert.ok(!result.isError, result.content[0]!.text);
    };
    const share = await makeShare();
    const page = async () => (await pub(`/s/${share.token}`)).text();
    assert.doesNotMatch(await page(), /class="credit"/, 'old.png has no credit');

    await credit('credit-1', {
      source: 'Photo <Archive>',
      licence: 'CC BY-SA 4.0',
      author: 'A. "Example"',
      url: 'https://photos.example/1?a=1&b="2"',
    });
    await credit('credit-2', { source: 'Own photo', licence: 'CC0', author: '', url: '' });
    const html = await page();
    assert.deepEqual(html.match(/<p class="credit">.*?<\/p>/g), [
      '<p class="credit">A. &#34;Example&#34; · CC BY-SA 4.0 · <a href="https://photos.example/1?a=1&#38;b=&#34;2&#34;" rel="noreferrer">Photo &#60;Archive&#62;</a></p>',
      '<p class="credit">CC0 · Own photo</p>',
    ]);
    // Each credit follows its own photo.
    assert.match(
      html,
      /img\/old\.png"[^>]*><img [^>]*><p class="credit">A\. .*?<\/p><img [^>]*><p class="credit">CC0/,
    );
  });

  it('gives each share its own token', async () => {
    assert.notEqual((await makeShare()).token, (await makeShare()).token);
  });

  it('cannot change data: only GET and HEAD under /s, and no other path', async () => {
    const share = await makeShare();
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const res = await pub(`/s/${share.token}`, { method, body: '{}' });
      assert.equal(res.status, 405, method);
    }
    assert.equal((await pub('/api/trips')).status, 404);
    assert.equal((await pub('/api/places')).status, 404);
    assert.equal((await pub('/')).status, 404);
    assert.equal(
      (await pub(`/api/trips/${tripId}/shares`)).status,
      404,
      'share management is not public',
    );
    const create = await pub(`/api/trips/${tripId}/shares`, { method: 'POST', body: '{}' });
    assert.equal(create.status, 404);
    // The editing handler has no /s route.
    assert.equal((await fetch(`${server.url}/s/${share.token}`)).status, 404);
    assert.equal((await owner(`/api/trips/${tripId}`)).status, 200);
  });

  it('answers a revoked, expired and unknown token with the same 404', async () => {
    const revoked = await makeShare();
    const expiring = await makeShare({ expiresAt: new Date(Date.now() + 300).toISOString() });
    const revoke = await owner(`/api/trips/${tripId}/shares/${revoked.token}`, {
      method: 'DELETE',
    });
    assert.equal(revoke.status, 204);
    await new Promise((r) => setTimeout(r, 400));

    const answers = await Promise.all(
      [revoked.token, expiring.token, 'A'.repeat(43), 'short'].map(async (t) => {
        const res = await pub(`/s/${t}`);
        return [res.status, await res.text()];
      }),
    );
    for (const answer of answers) assert.deepEqual(answer, [404, 'Not found']);
    const stillGood = await makeShare();
    assert.equal((await pub(`/s/${stillGood.token}`)).status, 200);
  });

  it('refuses a past expiry and unknown fields when creating a share', async () => {
    const past = await owner(`/api/trips/${tripId}/shares`, {
      method: 'POST',
      body: JSON.stringify({ expiresAt: '2020-01-01T00:00:00Z' }),
    });
    assert.equal(past.status, 400);
    const extra = await owner(`/api/trips/${tripId}/shares`, {
      method: 'POST',
      body: JSON.stringify({ tripId: 'x' }),
    });
    assert.equal(extra.status, 400);
  });

  it('stops serving a share when its trip is deleted', async () => {
    const share = await makeShare();
    await owner(`/api/trips/${tripId}`, { method: 'DELETE' });
    assert.equal((await pub(`/s/${share.token}`)).status, 404);
  });

  it('serves a shared photo without EXIF or GPS, even when the stored file has them', async () => {
    const share = await makeShare();
    const page = await (await pub(`/s/${share.token}`)).text();
    assert.ok(page.includes(`/s/${share.token}/img/old.png`));
    const res = await pub(`/s/${share.token}/img/old.png`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/png');
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.ok(!bytes.includes('eXIf'));
    assert.ok(!bytes.includes('GPS-FAKE'));
    // A file that is not a photo of this trip is not served.
    writeFileSync(join(dataDir, 'images', 'other.png'), pngWithGps());
    assert.equal((await pub(`/s/${share.token}/img/other.png`)).status, 404);
    assert.equal((await pub(`/s/${share.token}/img/..%2Fhobo.sqlite`)).status, 404);
    assert.equal((await pub(`/s/${share.token}/img/%ZZ`)).status, 404);
    assert.equal((await pub(`/s/${share.token}/img/.hidden.png`)).status, 404);
  });

  it('does not follow a symlink in the images folder out of it', async () => {
    writeFileSync(join(root, 'outside.png'), pngWithGps());
    rmSync(join(dataDir, 'images', 'old.png'));
    symlinkSync(join(root, 'outside.png'), join(dataDir, 'images', 'old.png'));
    const share = await makeShare();
    assert.equal((await pub(`/s/${share.token}/img/old.png`)).status, 404);
  });

  it('starts without the share page while its port is taken, and opens it once the port is free (F-008-T14)', async () => {
    const share = await makeShare();
    await server.close();
    const other = createServer();
    await new Promise<void>((done) => other.listen(0, '127.0.0.1', done));
    const { port } = other.address() as AddressInfo;
    try {
      server = await startServer({
        host: '127.0.0.1',
        port: 0,
        sharePort: port,
        shareRetryMs: 20,
        dataDir,
      });
      const open = async () =>
        ((await (await owner('/api/share-page')).json()) as { port: number | null }).port;
      assert.equal((await owner('/api/trips')).status, 200);
      assert.equal(server.shareUrl, undefined);
      assert.equal(await open(), null);
      await new Promise((done) => other.close(done));
      const end = Date.now() + 5000;
      while ((await open()) === null && Date.now() < end)
        await new Promise((r) => setTimeout(r, 20));
      assert.equal(await open(), port);
      assert.equal((await pub(`/s/${share.token}`)).status, 200);
    } finally {
      other.close();
    }
  });
});
