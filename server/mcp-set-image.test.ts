import { strict as assert } from 'node:assert';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { deflateSync } from 'node:zlib';
import type { Place } from '../src/app/core/place.ts';
import { startServer, type RunningServer } from './app.ts';
import { MAX_IMAGE_BYTES } from './images.ts';
import { handleMcpMessage, MCP_TOOLS, type McpWriteOptions } from './mcp.ts';
import { openPlaceStore, type PlaceStore } from './store.ts';

// Invented places, links and a synthetic 1x1 PNG only (AGENTS.md Privacy).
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
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])));
  return Buffer.concat([len, Buffer.from(type, 'ascii'), data, crc]);
}
/** A 1x1 PNG with a tEXt comment, which the service must strip. */
function png(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('tEXt', Buffer.from('Comment\x00Invented camera note', 'latin1')),
    chunk('IDAT', deflateSync(Buffer.from([0, 0x30, 0x60, 0x90]))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const ATTRIBUTION = {
  source: 'Wikimedia Commons',
  licence: 'CC BY-SA 4.0',
  author: 'Invented Photographer',
  url: 'https://images.example/castle',
};

describe('hobo_set_place_image (F-018-T03)', () => {
  let dataDir: string;
  let id = 0;

  beforeEach(() => {
    dataDir = join(mkdtempSync(join(tmpdir(), 'hobo-set-image-')), 'data');
  });
  afterEach(() => rmSync(join(dataDir, '..'), { recursive: true, force: true }));

  describe('over HTTP', () => {
    let server: RunningServer;
    beforeEach(async () => {
      server = await startServer({ host: '127.0.0.1', port: 0, dataDir, mapProvider: 'osrm' });
    });
    afterEach(async () => {
      await server.close();
    });

    const post = (path: string, body: unknown) =>
      fetch(server.url + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    const call = async (args: unknown) => {
      const res = await post('/mcp', {
        jsonrpc: '2.0',
        id: ++id,
        method: 'tools/call',
        params: { name: 'hobo_set_place_image', arguments: args },
      });
      assert.equal(res.status, 200);
      const { result } = (await res.json()) as {
        result: { isError?: boolean; content: { text: string }[] };
      };
      return { isError: result.isError === true, text: result.content[0]!.text };
    };
    const castle = async () =>
      (await (await post('/api/places', { name: 'Hill Castle' })).json()) as Place;

    it('stores base64 bytes stripped of metadata, and a repeated requestId writes nothing', async () => {
      const place = await castle();
      const args = {
        placeId: place.id,
        image: { base64: png().toString('base64') },
        attribution: ATTRIBUTION,
        requestId: 'castle-photo-1',
      };
      const first = await call(args);
      assert.equal(first.isError, false, first.text);
      const answer = JSON.parse(first.text) as { placeId: string; image: string };
      assert.equal(answer.placeId, place.id);
      assert.match(answer.image, /^[0-9a-f-]{36}\.png$/);
      assert.deepEqual(JSON.parse(first.text).attribution, ATTRIBUTION);

      const served = await fetch(`${server.url}/api/places/${place.id}/images/${answer.image}`);
      assert.equal(served.status, 200);
      const bytes = Buffer.from(await served.arrayBuffer());
      assert.equal(bytes.includes(Buffer.from('tEXt')), false);

      const repeat = await call({ ...args, image: { base64: 'AAAA' } });
      assert.deepEqual(JSON.parse(repeat.text), JSON.parse(first.text));
      const after = (await (await fetch(`${server.url}/api/places/${place.id}`)).json()) as Place;
      assert.deepEqual(after.images, [answer.image]);
    });

    it('refuses a wrong type, an oversize image, both sources and a private-address URL', async () => {
      const place = await castle();
      const base = { placeId: place.id, attribution: ATTRIBUTION };
      const wrongType = await call({
        ...base,
        image: { base64: Buffer.from('plain text, not a picture').toString('base64') },
        requestId: 'r-type',
      });
      assert.deepEqual(wrongType, { isError: true, text: 'image: not a JPEG, PNG or WebP image' });

      const oversize = await call({
        ...base,
        image: { base64: Buffer.alloc(MAX_IMAGE_BYTES + 1).toString('base64') },
        requestId: 'r-big',
      });
      assert.deepEqual(oversize, {
        isError: true,
        text: `image: larger than ${MAX_IMAGE_BYTES} bytes`,
      });

      const both = await call({
        ...base,
        image: { base64: 'AAAA', url: 'https://images.example/a.png' },
        requestId: 'r-both',
      });
      assert.deepEqual(both, { isError: true, text: 'image: give base64 or url, not both' });

      const privateUrl = await call({
        ...base,
        image: { url: 'https://127.0.0.1/a.png' },
        requestId: 'r-private',
      });
      assert.deepEqual(privateUrl, {
        isError: true,
        text: 'image.url: 127.0.0.1 is not a public address',
      });

      const after = (await (await fetch(`${server.url}/api/places/${place.id}`)).json()) as Place;
      assert.deepEqual(after.images, []);
    });

    it("lists a place's image credits for the gallery (F-018-T04)", async () => {
      const place = await castle();
      const { text } = await call({
        placeId: place.id,
        image: { base64: png().toString('base64') },
        attribution: ATTRIBUTION,
        requestId: 'r-credits',
      });
      const image = (JSON.parse(text) as { image: string }).image;
      const uploaded = await fetch(`${server.url}/api/places/${place.id}/images`, {
        method: 'POST',
        headers: { 'content-type': 'image/png' },
        body: png(),
      });
      assert.equal(uploaded.status, 201);

      const credits = await fetch(`${server.url}/api/places/${place.id}/attributions`);
      assert.equal(credits.status, 200);
      assert.deepEqual(await credits.json(), { [image]: ATTRIBUTION });

      const unknown = await fetch(`${server.url}/api/places/no-such-place/attributions`);
      assert.equal(unknown.status, 404);
      const wrongMethod = await post(`/api/places/${place.id}/attributions`, {});
      assert.equal(wrongMethod.status, 405);
    });

    it('drops the attribution when the image leaves its place', async () => {
      const place = await castle();
      const { text } = await call({
        placeId: place.id,
        image: { base64: png().toString('base64') },
        attribution: ATTRIBUTION,
        requestId: 'r-remove',
      });
      const image = (JSON.parse(text) as { image: string }).image;
      const removed = await fetch(`${server.url}/api/places/${place.id}/images/${image}`, {
        method: 'DELETE',
      });
      assert.equal(removed.status, 204);
      await server.close();
      const store = openPlaceStore(join(dataDir, 'hobo.sqlite'));
      try {
        assert.equal(store.imageAttribution(image), undefined);
      } finally {
        store.close();
        server = await startServer({ host: '127.0.0.1', port: 0, dataDir, mapProvider: 'osrm' });
      }
    });
  });

  describe('by URL and its checks', () => {
    let store: PlaceStore;
    beforeEach(() => {
      store = openPlaceStore(join(dataDir, '..', 'hobo-test.sqlite'));
    });
    afterEach(() => store.close());

    const call = async (
      args: unknown,
      fetchImage: NonNullable<McpWriteOptions['fetchImage']> = async () => ({
        ok: true,
        bytes: png(),
      }),
    ) => {
      const reply = (await handleMcpMessage(
        {
          jsonrpc: '2.0',
          id: ++id,
          method: 'tools/call',
          params: { name: 'hobo_set_place_image', arguments: args },
        },
        store,
        undefined,
        { imagesDir: join(dataDir, 'images'), fetchImage },
      )) as { result: { isError?: boolean; content: { text: string }[] } };
      return { isError: reply.result.isError === true, text: reply.result.content[0]!.text };
    };
    const place = () =>
      store.create({
        name: 'Hill Castle',
        description: '',
        images: [],
        category: null,
        tags: [],
        notes: '',
        privateNotes: '',
        location: null,
        timeSpent: null,
      });

    it('stores a fetched image with its attribution', async () => {
      const p = place();
      let asked = '';
      const { isError, text } = await call(
        {
          placeId: p.id,
          image: { url: 'https://images.example/castle.png' },
          attribution: { ...ATTRIBUTION, author: '', url: '' },
          requestId: 'url-1',
        },
        async (url) => {
          asked = url;
          return { ok: true, bytes: png() };
        },
      );
      assert.equal(isError, false, text);
      assert.equal(asked, 'https://images.example/castle.png');
      const { image } = JSON.parse(text) as { image: string };
      assert.deepEqual(store.get(p.id)!.images, [image]);
      assert.deepEqual(store.imageAttribution(image), { ...ATTRIBUTION, author: '', url: '' });
    });

    it('passes on the fetch refusal and names the field of a bad argument', async () => {
      const p = place();
      const base = {
        placeId: p.id,
        image: { url: 'https://images.example/a.png' },
        attribution: ATTRIBUTION,
        requestId: 'bad-1',
      };
      const tooBig = await call(base, async () => ({
        ok: false,
        error: `image: larger than ${MAX_IMAGE_BYTES} bytes`,
      }));
      assert.deepEqual(tooBig, {
        isError: true,
        text: `image: larger than ${MAX_IMAGE_BYTES} bytes`,
      });
      const cases: [unknown, string][] = [
        [{ ...base, placeId: 'no-such-place' }, 'placeId: no saved place has this id'],
        [{ ...base, image: {} }, 'image: give base64 or url'],
        [{ ...base, image: { base64: 'not base64!' } }, 'image.base64: not valid base64'],
        [{ ...base, requestId: '' }, 'requestId: 1 to 100 characters'],
        [
          { ...base, attribution: { ...ATTRIBUTION, url: 'http://images.example/a' } },
          'attribution.url: an https: link, or empty for your own image',
        ],
        [
          { ...base, attribution: { ...ATTRIBUTION, licence: '' } },
          'attribution.licence: 1 to 100 characters',
        ],
        [
          { ...base, attribution: { ...ATTRIBUTION, extra: 'x' } },
          'attribution.extra: not a field of attribution',
        ],
      ];
      for (const [args, text] of cases) assert.deepEqual(await call(args), { isError: true, text });
      assert.deepEqual(store.get(p.id)!.images, []);
    });

    it('removes the written file when the store write fails', async () => {
      const p = place();
      const real = store;
      store = {
        ...real,
        addAttributedImage: () => {
          throw new Error('invented store failure');
        },
      };
      try {
        await assert.rejects(
          call({
            placeId: p.id,
            image: { base64: png().toString('base64') },
            attribution: ATTRIBUTION,
            requestId: 'fail-1',
          }),
          /invented store failure/,
        );
      } finally {
        store = real;
      }
      assert.deepEqual(readdirSync(join(dataDir, 'images')), []);
      assert.deepEqual(store.get(p.id)!.images, []);
    });

    it('is declared as a write the gate asks about', () => {
      const tool = MCP_TOOLS.find((t) => t.name === 'hobo_set_place_image')!;
      assert.match(tool.description, /^CHANGES DATA:/);
      assert.deepEqual(tool.annotations, {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
      });
    });
  });
});
