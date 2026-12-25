import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { deflateSync } from 'node:zlib';
import type { Place } from '../src/app/core/place.ts';
import { startServer, type RunningServer } from './app.ts';
import type { ImageFetchResult } from './image-fetch.ts';

const ROOT = join(import.meta.dirname, '..');
const EXPECTED_VERSION = (
  JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { version: string }
).version;
const PAGE = '<!doctype html><title>Hobo</title><hobo-root></hobo-root>';

interface HealthBody {
  app: string;
  version: string;
  lastUse: string;
  busy: boolean;
}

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

/** Synthetic 1x1 RGB PNG for upload tests. */
function makePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(Buffer.from([0, 0x20, 0x40, 0x60]))),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function rawHttp(
  url: string,
  path: string,
  options: { method?: string; headers?: Record<string, string>; body?: string },
): Promise<{ status: number; body: string }> {
  const { hostname, port } = new URL(url);
  return new Promise((resolve, reject) => {
    const req = request(
      { host: hostname, port, path, method: options.method ?? 'GET', headers: options.headers },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () =>
          resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }),
        );
      },
    );
    req.on('error', reject);
    req.end(options.body);
  });
}

describe('app health, lastUse, busy and page CSP (F-038-T01)', () => {
  let root: string;
  let dataDir: string;
  let pageDir: string;
  let server: RunningServer;
  let clockMs: number;
  let fetchImageImpl: ((url: string) => Promise<ImageFetchResult>) | undefined;

  const advance = (ms: number) => {
    clockMs += ms;
    return new Date(clockMs).toISOString();
  };

  const health = async () => {
    const res = await fetch(`${server.url}/app/health`);
    return { res, body: (await res.json()) as HealthBody };
  };

  const createPlace = async (name: string) =>
    (await (
      await fetch(`${server.url}/api/places`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name }),
      })
    ).json()) as Place;

  beforeEach(async () => {
    root = mkdtempSync(join(tmpdir(), 'hobo-health-'));
    dataDir = join(root, 'data');
    pageDir = join(root, 'page');
    mkdirSync(pageDir, { recursive: true });
    writeFileSync(join(pageDir, 'index.html'), PAGE);
    writeFileSync(join(pageDir, 'main-1.js'), 'export {};');
    clockMs = Date.parse('2026-12-25T10:00:00.000Z');
    fetchImageImpl = undefined;
    server = await startServer({
      host: '127.0.0.1',
      port: 0,
      dataDir,
      pageDir,
      now: () => new Date(clockMs),
      fetchImage: async (url) => {
        if (!fetchImageImpl) return { ok: false, error: 'image fetch disabled in test' };
        return fetchImageImpl(url);
      },
    });
  });

  afterEach(async () => {
    await server.close();
    rmSync(root, { recursive: true, force: true });
  });

  it('answers GET /app/health with exact fields, no-store, no CORS and loopback Host', async () => {
    const startedAt = new Date(clockMs).toISOString();
    const { res, body } = await health();
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    for (const [name] of res.headers) {
      assert.ok(
        !name.toLowerCase().startsWith('access-control-'),
        `unexpected CORS header ${name}`,
      );
    }
    assert.deepEqual(Object.keys(body).sort(), ['app', 'busy', 'lastUse', 'version']);
    assert.deepEqual(body, {
      app: 'hobo',
      version: EXPECTED_VERSION,
      lastUse: startedAt,
      busy: false,
    });

    assert.equal((await fetch(`${server.url}/app/health`, { method: 'POST' })).status, 405);
    assert.equal((await fetch(`${server.url}/app/health`, { method: 'OPTIONS' })).status, 405);

    const { port } = new URL(server.url);
    for (const host of [`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`]) {
      const ok = await rawHttp(server.url, '/app/health', { headers: { host } });
      assert.equal(ok.status, 200, host);
    }
    for (const host of ['evil.example', `192.168.1.5:${port}`, '127.0.0.1.evil.example']) {
      const refused = await rawHttp(server.url, '/app/health', { headers: { host } });
      assert.equal(refused.status, 421, host);
    }
  });

  it('moves lastUse only on exact-Origin POST ping and real /mcp requests', async () => {
    const startedAt = new Date(clockMs).toISOString();
    const place = await createPlace('Lantern Hill');
    const upload = await fetch(`${server.url}/api/places/${place.id}/images`, {
      method: 'POST',
      headers: { 'content-type': 'image/png' },
      body: makePng(),
    });
    assert.equal(upload.status, 201);
    const [imageName] = ((await upload.json()) as Place).images;

    advance(60_000);
    // Opened pages, assets, images, health and API reads never move lastUse.
    assert.equal((await fetch(`${server.url}/`)).status, 200);
    assert.equal((await fetch(`${server.url}/places`)).status, 200);
    assert.equal((await fetch(`${server.url}/main-1.js`)).status, 200);
    assert.equal((await fetch(`${server.url}/api/places`)).status, 200);
    const imageRes = await fetch(`${server.url}/api/places/${place.id}/images/${imageName}`);
    assert.equal(imageRes.status, 200);
    assert.equal((await health()).body.lastUse, startedAt);

    // Missing or foreign Origin, cross-site Sec-Fetch-Site and GET on /app/ping never move lastUse.
    assert.equal((await fetch(`${server.url}/app/ping`)).status, 405);
    assert.equal((await fetch(`${server.url}/app/ping`, { method: 'POST' })).status, 403);
    const { port } = new URL(server.url);
    for (const origin of [
      'https://evil.example',
      `http://localhost:${port}`,
      `${server.url}/`,
      'null',
    ]) {
      const res = await fetch(`${server.url}/app/ping`, {
        method: 'POST',
        headers: { origin },
      });
      assert.equal(res.status, 403, origin);
    }
    const crossSite = await fetch(`${server.url}/app/ping`, {
      method: 'POST',
      headers: { origin: server.url, 'sec-fetch-site': 'cross-site' },
    });
    assert.equal(crossSite.status, 403);
    assert.equal((await health()).body.lastUse, startedAt);

    // Exact app Origin on POST /app/ping moves lastUse.
    const pingTime = advance(60_000);
    const ping = await fetch(`${server.url}/app/ping`, {
      method: 'POST',
      headers: { origin: server.url, 'sec-fetch-site': 'same-origin' },
    });
    assert.equal(ping.status, 204);
    assert.equal(ping.headers.get('cache-control'), 'no-store');
    assert.equal((await health()).body.lastUse, pingTime);

    // Non-real or cross-site /mcp requests never move lastUse.
    advance(60_000);
    const noJson = await fetch(`${server.url}/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(noJson.status, 415);
    const foreignMcp = await fetch(`${server.url}/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
    });
    assert.equal(foreignMcp.status, 403);
    const mcpPing = await fetch(`${server.url}/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'ping' }),
    });
    assert.equal(mcpPing.status, 200);
    const unknownTool = await fetch(`${server.url}/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: { name: 'no_such_tool', arguments: {} },
      }),
    });
    assert.equal(unknownTool.status, 200);
    assert.equal((await health()).body.lastUse, pingTime);

    // A real /mcp tool request with application/json moves lastUse.
    const mcpTime = advance(60_000);
    const realMcp = await fetch(`${server.url}/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: { name: 'list_places', arguments: {} },
      }),
    });
    assert.equal(realMcp.status, 200);
    assert.equal((await health()).body.lastUse, mcpTime);
  });

  it('reports busy while saves or uploads run, and false after success or failure', async () => {
    const place = await createPlace('Cedar Cove');
    const { port } = new URL(server.url);

    // 1. In-flight image upload -> busy true, then false after 201.
    const png = makePng();
    const upload = request({
      host: '127.0.0.1',
      port,
      method: 'POST',
      path: `/api/places/${place.id}/images`,
      headers: { 'content-type': 'image/png', 'content-length': String(png.length) },
    });
    upload.flushHeaders();
    const uploadDone = new Promise<number>((resolve, reject) => {
      upload.on('response', (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode ?? 0));
      });
      upload.on('error', reject);
    });
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.equal((await health()).body.busy, true);
    upload.end(png);
    assert.equal(await uploadDone, 201);
    assert.equal((await health()).body.busy, false);

    // 2. Failing upload (invalid image bytes) -> busy true while running, false after 415.
    const badBytes = Buffer.from('<svg></svg>');
    const failing = request({
      host: '127.0.0.1',
      port,
      method: 'POST',
      path: `/api/places/${place.id}/images`,
      headers: { 'content-type': 'image/png', 'content-length': String(badBytes.length) },
    });
    failing.flushHeaders();
    const failingDone = new Promise<number>((resolve, reject) => {
      failing.on('response', (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode ?? 0));
      });
      failing.on('error', reject);
    });
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.equal((await health()).body.busy, true);
    failing.end(badBytes);
    assert.equal(await failingDone, 415);
    assert.equal((await health()).body.busy, false);

    // 3. Failing save (validation 400) -> busy true while reading body, false after failure.
    const badPlace = Buffer.from(JSON.stringify({ name: '' }));
    const save = request({
      host: '127.0.0.1',
      port,
      method: 'POST',
      path: '/api/places',
      headers: { 'content-type': 'application/json', 'content-length': String(badPlace.length) },
    });
    save.flushHeaders();
    const saveDone = new Promise<number>((resolve, reject) => {
      save.on('response', (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode ?? 0));
      });
      save.on('error', reject);
    });
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.equal((await health()).body.busy, true);
    save.end(badPlace);
    assert.equal(await saveDone, 400);
    assert.equal((await health()).body.busy, false);

    // 4. Async MCP write tool (hobo_set_place_image) -> busy true while fetching, false after failure.
    let finishFetch!: () => void;
    let fetchStarted!: () => void;
    const started = new Promise<void>((resolve) => (fetchStarted = resolve));
    fetchImageImpl = async () => {
      fetchStarted();
      await new Promise<void>((resolve) => (finishFetch = resolve));
      return { ok: false, error: 'image: download failed' };
    };
    const mcpWrite = fetch(`${server.url}/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'hobo_set_place_image',
          arguments: {
            placeId: place.id,
            image: { url: 'https://images.example/photo.png' },
            attribution: { source: 'Archive', licence: 'CC0', author: '', url: '' },
            requestId: 'busy-test-1',
          },
        },
      }),
    });
    await started;
    assert.equal((await health()).body.busy, true);
    finishFetch();
    assert.equal((await mcpWrite).status, 200);
    assert.equal((await health()).body.busy, false);
  });

  it("sends Content-Security-Policy: frame-ancestors 'none' on every page answer", async () => {
    for (const path of ['/', '/places', '/trips/abc', '/main-1.js']) {
      const res = await fetch(`${server.url}${path}`);
      assert.equal(res.status, 200, path);
      assert.equal(res.headers.get('content-security-policy'), "frame-ancestors 'none'", path);
      assert.equal(res.headers.get('x-frame-options'), 'DENY', path);
    }
    assert.equal((await fetch(`${server.url}/app/unknown`)).status, 404);
  });
});
