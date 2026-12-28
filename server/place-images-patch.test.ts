import { strict as assert } from 'node:assert';
import { deflateSync } from 'node:zlib';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { Place } from '../src/app/core/place.ts';
import { startServer, type RunningServer } from './app.ts';

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) {
    c ^= byte;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

/** Synthetic 1x1 RGB PNG, invented. */
function tinyPng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(Buffer.from([0x00, 0x30, 0x60, 0x90]))),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

describe('PATCH of a place image list (B-028-T01)', () => {
  let dataDir: string;
  let server: RunningServer;

  beforeEach(async () => {
    dataDir = join(mkdtempSync(join(tmpdir(), 'hobo-patch-img-')), 'data');
    server = await startServer({ host: '127.0.0.1', port: 0, dataDir });
  });
  afterEach(async () => {
    await server.close();
    rmSync(join(dataDir, '..'), { recursive: true, force: true });
  });

  const createPlace = async (name: string) =>
    (await (
      await fetch(server.url + '/api/places', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name }),
      })
    ).json()) as Place;

  const upload = async (id: string) =>
    (await (
      await fetch(`${server.url}/api/places/${id}/images`, {
        method: 'POST',
        headers: { 'content-type': 'image/png' },
        body: tinyPng(),
      })
    ).json()) as Place;

  const patchImages = (id: string, images: string[]) =>
    fetch(`${server.url}/api/places/${id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ images }),
    });

  it('rejects a name the place does not have, and the name of another place', async () => {
    const first = await createPlace('Alder Cove');
    const second = await createPlace('Birch Ridge');
    const other = (await upload(second.id)).images[0]!;
    const own = (await upload(first.id)).images[0]!;

    assert.equal((await patchImages(first.id, ['invented.png'])).status, 400);
    assert.equal((await patchImages(first.id, [own, other])).status, 400);
    const after = (await (await fetch(`${server.url}/api/places/${first.id}`)).json()) as Place;
    assert.deepEqual(after.images, [own]);
  });

  it('reorders the images the place has', async () => {
    const place = await createPlace('Cedar Pass');
    const a = (await upload(place.id)).images[0]!;
    const b = (await upload(place.id)).images[1]!;
    const res = await patchImages(place.id, [b, a]);
    assert.equal(res.status, 200);
    assert.deepEqual(((await res.json()) as Place).images, [b, a]);
  });

  it('removes the file of an image taken out of the list', async () => {
    const place = await createPlace('Dune Gate');
    const name = (await upload(place.id)).images[0]!;
    assert.equal(existsSync(join(dataDir, 'images', name)), true);
    assert.equal((await patchImages(place.id, [])).status, 200);
    assert.equal(existsSync(join(dataDir, 'images', name)), false);
  });

  it('keeps the file and credit of a removed image while another place uses it', async () => {
    const first = await createPlace('Elm Landing');
    const credit = { source: 'Own photo', licence: 'CC0', author: '', url: '' };
    const res = await fetch(server.url + '/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'hobo_set_place_image',
          arguments: {
            placeId: first.id,
            image: { base64: tinyPng().toString('base64') },
            attribution: credit,
            requestId: 'shared-1',
          },
        },
      }),
    });
    assert.equal(res.status, 200);
    const getPlace = async (id: string) =>
      (await (await fetch(`${server.url}/api/places/${id}`)).json()) as Place;
    const name = (await getPlace(first.id)).images[0]!;
    const make = async (placeName: string) =>
      (await (
        await fetch(server.url + '/api/places', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name: placeName, images: [name] }),
        })
      ).json()) as Place;
    const second = await make('Fern Hollow');
    const credits = async (id: string) =>
      (await fetch(`${server.url}/api/places/${id}/attributions`)).json();

    assert.equal((await patchImages(first.id, [])).status, 200);
    assert.equal(existsSync(join(dataDir, 'images', name)), true);
    assert.deepEqual(await credits(second.id), { [name]: credit });

    assert.equal((await patchImages(second.id, [])).status, 200);
    assert.equal(existsSync(join(dataDir, 'images', name)), false);
    assert.deepEqual(await credits((await make('Gale Point')).id), {}, 'the credit is gone too');
  });

  it('leaves every image alone when the PATCH does not name images, or is refused', async () => {
    const place = await createPlace('Heron Bay');
    const name = (await upload(place.id)).images[0]!;
    const patch = (body: object, headers = {}) =>
      fetch(`${server.url}/api/places/${place.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify(body),
      });
    assert.equal((await patch({ name: 'Heron Quay' })).status, 200);
    assert.equal((await patch({ images: ['invented.png'] })).status, 400);
    assert.equal((await patch({ images: [] }, { 'if-match': '"an older state"' })).status, 412);
    assert.equal(existsSync(join(dataDir, 'images', name)), true);
  });
});
