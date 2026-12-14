import { strict as assert } from 'node:assert';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { GeocodeCandidate } from '../src/app/maps/map-provider.ts';
import { startServer, type RunningServer } from './app.ts';
import { MapProviderError } from './map-adapter.ts';
import { createNominatimSearch } from './nominatim-geocoder.ts';

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const fixture = (name: string) => readFileSync(join(FIXTURES, name), 'utf8');
const json = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'content-type': 'application/json' } });

const BASE = 'http://nominatim.fixture.test:8080';

interface Call {
  url: string;
  init: RequestInit | undefined;
}

function recordedFetch(answer: () => Response = () => json(fixture('nominatim/search.json'))) {
  const calls: Call[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    calls.push({ url: typeof input === 'string' ? input : String(input), init });
    return answer();
  };
  return { fetchImpl, calls };
}

describe('Nominatim place search against a recorded fixture (F-013-T02)', () => {
  it('geocodes and autocompletes through /search on the configured base URL only', async () => {
    const { fetchImpl, calls } = recordedFetch();
    const search = createNominatimSearch({ baseUrl: `${BASE}/`, fetchImpl });
    const expected: GeocodeCandidate[] = [
      {
        label: 'Harbour Quay, Portwind, Coast Shire, Inventedland',
        location: { lat: 45.1, lng: 9.1 },
        country: 'Inventedland',
        region: 'Coast Shire',
        locality: 'Portwind',
      },
      {
        label: 'Clocktower Square, Millhaven, Inland Vale, Inventedland',
        location: { lat: 45.22, lng: 9.25 },
        country: 'Inventedland',
        region: 'Inland Vale',
        locality: 'Millhaven',
      },
    ];
    assert.deepEqual(await search.geocode({ query: ' Harbour & Quay ', limit: 3 }), expected);
    assert.deepEqual(await search.autocomplete({ query: 'Harb' }), expected);
    const first = new URL(calls[0]!.url);
    assert.equal(first.origin, BASE);
    assert.equal(first.pathname, '/search');
    assert.equal(first.searchParams.get('q'), 'Harbour & Quay');
    assert.equal(first.searchParams.get('limit'), '3');
    assert.equal(first.searchParams.get('format'), 'jsonv2');
    assert.equal(new URL(calls[1]!.url).searchParams.get('limit'), '5');
    assert.ok(calls.every((c) => c.init?.redirect === 'error' && c.init.method === 'GET'));
  });

  it('skips rows without a usable coordinate or name', async () => {
    const rows = [
      { lat: 'north', lon: '9.1', display_name: 'Bad latitude' },
      { lat: '45.1', lon: '200', display_name: 'Out of range' },
      { lat: '45.1', lon: '9.1' },
      { lat: '45.3', lon: '9.4', display_name: 'Greyfell' },
    ];
    const search = createNominatimSearch({
      baseUrl: BASE,
      fetchImpl: recordedFetch(() => json(JSON.stringify(rows))).fetchImpl,
    });
    assert.deepEqual(await search.geocode({ query: 'x' }), [
      {
        label: 'Greyfell',
        location: { lat: 45.3, lng: 9.4 },
        country: null,
        region: null,
        locality: null,
      },
    ]);
  });

  it('maps 429, other refusals, an unreachable service and bad answers to provider errors', async () => {
    const logged: string[] = [];
    const failing = (answer: () => Response) =>
      createNominatimSearch({
        baseUrl: BASE,
        fetchImpl: recordedFetch(answer).fetchImpl,
        log: (message) => logged.push(message),
      });
    const rejects = (promise: Promise<unknown>, status: number, code: string) =>
      assert.rejects(
        () => promise,
        (err: unknown) =>
          err instanceof MapProviderError &&
          err.status === status &&
          err.code === code &&
          !err.userMessage.includes('raw upstream detail'),
      );

    await rejects(failing(() => json('{}', 429)).geocode({ query: 'x' }), 429, 'quota_exceeded');
    await rejects(
      failing(() => json('raw upstream detail', 500)).geocode({ query: 'x' }),
      502,
      'upstream_error',
    );
    assert.deepEqual(logged, ['Nominatim 500']);
    await rejects(
      failing(() => json('{"not":"a list"}')).autocomplete({ query: 'x' }),
      502,
      'upstream_error',
    );
    await rejects(
      failing(() => new Response('<html>raw upstream detail</html>')).geocode({ query: 'x' }),
      502,
      'upstream_error',
    );
    const down = createNominatimSearch({
      baseUrl: BASE,
      fetchImpl: async () => {
        throw new TypeError('fetch failed: connect ECONNREFUSED 192.0.2.10:8080');
      },
    });
    await assert.rejects(
      () => down.geocode({ query: 'x' }),
      (err: unknown) =>
        err instanceof MapProviderError &&
        err.code === 'upstream_error' &&
        !err.userMessage.includes('ECONNREFUSED'),
    );
  });

  it('gives up on a call that outlasts the timeout as upstream_error', async () => {
    const hanging: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      });
    const search = createNominatimSearch({ baseUrl: BASE, fetchImpl: hanging, timeoutMs: 20 });
    await assert.rejects(
      () => search.geocode({ query: 'x' }),
      (err: unknown) =>
        err instanceof MapProviderError &&
        err.code === 'upstream_error' &&
        /did not answer/.test(err.userMessage),
    );
  });
});

describe('Nominatim usage policy (F-013-T02)', () => {
  it('sends at most one request a second, in order, with an identifying User-Agent', async () => {
    const { fetchImpl, calls } = recordedFetch();
    let clock = 5_000;
    const starts: number[] = [];
    const waits: number[] = [];
    const search = createNominatimSearch({
      baseUrl: BASE,
      fetchImpl: async (input, init) => {
        starts.push(clock);
        return fetchImpl(input, init);
      },
      now: () => clock,
      sleep: async (ms) => {
        waits.push(ms);
        clock += ms;
      },
    });
    await Promise.all([
      search.autocomplete({ query: 'Ha' }),
      search.autocomplete({ query: 'Har' }),
      search.geocode({ query: 'Harbour' }),
    ]);
    assert.deepEqual(starts, [5_000, 6_000, 7_000]);
    assert.deepEqual(waits, [1_000, 1_000]);
    assert.deepEqual(
      calls.map((c) => new URL(c.url).searchParams.get('q')),
      ['Ha', 'Har', 'Harbour'],
    );
    const agent = new Headers(calls[0]!.init?.headers).get('user-agent') ?? '';
    assert.match(agent, /^hobo-trip-planner\/\d/);
  });

  it('a failed call still spaces the next one', async () => {
    let clock = 0;
    const waits: number[] = [];
    const search = createNominatimSearch({
      baseUrl: BASE,
      fetchImpl: recordedFetch(() => json('[]', 500)).fetchImpl,
      log: () => {},
      now: () => clock,
      sleep: async (ms) => {
        waits.push(ms);
        clock += ms;
      },
    });
    await assert.rejects(() => search.geocode({ query: 'a' }));
    await assert.rejects(() => search.geocode({ query: 'b' }));
    assert.deepEqual(waits, [1_000]);
  });
});

describe('local /api/maps place search with nominatimBaseUrl (F-013-T02)', () => {
  let dataDir: string;
  let server: RunningServer | undefined;

  beforeEach(() => (dataDir = mkdtempSync(join(tmpdir(), 'hobo-nominatim-api-'))));
  afterEach(async () => {
    await server?.close();
    server = undefined;
    rmSync(dataDir, { recursive: true, force: true });
  });

  it('searches places through Nominatim with OSRM routing and no key', async () => {
    const { fetchImpl, calls } = recordedFetch();
    server = await startServer({
      host: '127.0.0.1',
      port: 0,
      dataDir,
      mapProvider: 'osrm',
      osrmBaseUrl: 'http://osrm.fixture.test:5000',
      nominatimBaseUrl: BASE,
      fetchImpl,
    });
    const get = (path: string) => fetch(`${server!.url}/api/maps/${path}?q=Portwind`);

    const found = await get('geocode');
    assert.equal(found.status, 200);
    assert.equal(JSON.stringify(await found.json()).includes('Harbour Quay'), true);
    const suggested = await get('autocomplete');
    assert.equal(suggested.status, 200);
    assert.ok(calls.every((c) => new URL(c.url).origin === BASE));
  });
});
