import { strict as assert } from 'node:assert';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Place } from '../src/app/core/place.ts';
import type { HoboSettings, Trip } from '../src/app/core/trip.ts';
import { buildTripExport } from '../src/app/core/trip-export.ts';
import { startServer, type RunningServer } from './app.ts';

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const routeFixture = readFileSync(join(FIXTURES, 'osrm/route-car.json'), 'utf8');

// Invented places, home and trip only (AGENTS.md Privacy); every route answers from the recorded OSRM fixture.
describe('MCP endpoint (F-011-T01)', () => {
  let dataDir: string;
  let server: RunningServer;
  let id = 0;

  const api = (path: string, body: unknown) =>
    fetch(server.url + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  const rpc = async (method: string, params?: unknown) => {
    const res = await api('/mcp', { jsonrpc: '2.0', id: ++id, method, params });
    assert.equal(res.status, 200);
    return (await res.json()) as {
      id: number;
      result: {
        protocolVersion: string;
        capabilities: object;
        tools: { name: string; annotations: { readOnlyHint: boolean } }[];
        isError?: boolean;
        content: { text: string }[];
      };
      error?: { code: number };
    };
  };
  const callTool = async (name: string, args: unknown) => {
    const { result } = await rpc('tools/call', { name, arguments: args });
    return { isError: result.isError === true, text: result.content[0]!.text };
  };

  beforeEach(async () => {
    dataDir = join(mkdtempSync(join(tmpdir(), 'hobo-mcp-')), 'data');
    server = await startServer({
      host: '127.0.0.1',
      port: 0,
      dataDir,
      mapProvider: 'osrm',
      osrmBaseUrl: 'http://osrm.test',
      fetchImpl: async () =>
        new Response(routeFixture, { headers: { 'content-type': 'application/json' } }),
    });
  });
  afterEach(async () => {
    await server.close();
    rmSync(join(dataDir, '..'), { recursive: true, force: true });
  });

  it('refuses an argument no tool schema names, by that name (B-027-T01)', async () => {
    const calls: [string, Record<string, unknown>][] = [
      ['list_places', { categroy: 'sight' }],
      ['get_trip', { trip: 'x', categroy: 1 }],
      ['trip_totals', { trip: 'x', categroy: 1 }],
      ['hobo_find_place', { query: 'x', categroy: 1 }],
      ['hobo_add_place_to_trip', { tripId: 'x', requestId: 'r', categroy: 1 }],
      ['hobo_set_place_image', { placeId: 'x', requestId: 'r', categroy: 1 }],
    ];
    for (const [name, args] of calls) {
      const answer = await callTool(name, args);
      assert.equal(answer.isError, true, name);
      assert.equal(answer.text, `categroy: not an argument of ${name}`);
    }
  });

  it('refuses an argument named like a part every object has (B-027-T01)', async () => {
    for (const name of ['constructor', 'toString']) {
      const answer = await callTool('list_places', { [name]: 1 });
      assert.equal(answer.isError, true, name);
      assert.equal(answer.text, `${name}: not an argument of list_places`);
    }
  });

  async function seed() {
    const place = async (fields: object) =>
      (await (await api('/api/places', fields)).json()) as Place;
    const lighthouse = await place({
      name: 'Old Lighthouse',
      category: 'sight',
      tags: ['coast'],
      location: { lat: 45.22, lng: 9.25 },
      timeSpent: '2h',
      privateNotes: 'Spare key under the blue pot',
    });
    await place({ name: 'Fern Cafe', category: 'food', tags: ['coffee'] });
    const trip = (await (
      await api('/api/trips', {
        name: 'Coast Weekend',
        startDate: '2026-09-05',
        endDate: '2026-09-06',
        from: { name: 'Harbour Base', location: { lat: 45.1, lng: 9.1 } },
        to: { name: 'Harbour Base', location: { lat: 45.1, lng: 9.1 } },
        days: [
          { date: '2026-09-05', stops: [lighthouse.id] },
          { date: '2026-09-06', stops: [] },
        ],
      })
    ).json()) as Trip;
    return { lighthouse, trip };
  }

  it('answers the handshake and lists the read tools, then the write tool (F-018-T03)', async () => {
    const init = await rpc('initialize', { protocolVersion: '2025-06-18' });
    assert.equal(init.result.protocolVersion, '2025-06-18');
    assert.deepEqual(init.result.capabilities, { tools: {} });
    const note = await api('/mcp', { jsonrpc: '2.0', method: 'notifications/initialized' });
    assert.equal(note.status, 202);

    const { result } = await rpc('tools/list');
    const tools = result.tools;
    assert.deepEqual(
      tools.map((t) => t.name),
      [
        'list_places',
        'get_trip',
        'trip_totals',
        'hobo_find_place',
        'hobo_add_place_to_trip',
        'hobo_set_place_image',
      ],
    );
    assert.ok(tools.slice(0, 4).every((t) => t.annotations.readOnlyHint));
    assert.ok(tools.slice(4).every((t) => t.annotations.readOnlyHint === false));
  });

  it('lists places, with filters', async () => {
    await seed();
    const all = JSON.parse((await callTool('list_places', {})).text) as Place[];
    assert.deepEqual(all.map((p) => p.name).sort(), ['Fern Cafe', 'Old Lighthouse']);
    const food = JSON.parse((await callTool('list_places', { category: 'food' })).text) as Place[];
    assert.deepEqual(
      food.map((p) => p.name),
      ['Fern Cafe'],
    );
    const named = JSON.parse((await callTool('list_places', { query: 'LIGHT' })).text) as Place[];
    assert.equal(named.length, 1);
  });

  it('says how many images a place has and links the first (F-011-T05, for nerv:F-143-T03)', async () => {
    const post = async (fields: object) =>
      (await (await api('/api/places', fields)).json()) as Place;
    const tower = await post({
      name: 'Bell Tower',
      category: 'sight',
      tags: ['town'],
      images: ['first-view.png', 'second-view.jpg'],
    });
    await post({ name: 'Moss Bakery', category: 'food', tags: ['town'] });
    type Listed = { name: string; imageCount: number; firstImageUrl: string | null };
    const list = async (args: object) =>
      (JSON.parse((await callTool('list_places', args)).text) as Listed[]).map(
        ({ name, imageCount, firstImageUrl }) => ({ name, imageCount, firstImageUrl }),
      );
    const towerRow = {
      name: 'Bell Tower',
      imageCount: 2,
      firstImageUrl: `/api/places/${tower.id}/images/first-view.png`,
    };
    const bakeryRow = { name: 'Moss Bakery', imageCount: 0, firstImageUrl: null };
    const byName = (a: Listed, b: Listed) => a.name.localeCompare(b.name);
    assert.deepEqual((await list({})).sort(byName), [towerRow, bakeryRow]);
    assert.deepEqual(await list({ category: 'food' }), [bakeryRow]);
    assert.deepEqual((await list({ tag: 'town' })).sort(byName), [towerRow, bakeryRow]);
    assert.deepEqual(await list({ query: 'bell' }), [towerRow]);
    assert.equal((await callTool('list_places', { tag: 3 })).isError, true);

    const { result } = await rpc('tools/list');
    const described = (result.tools as unknown as { name: string; description: string }[]).find(
      (t) => t.name === 'list_places',
    )!.description;
    assert.match(described, /imageCount/);
    assert.match(described, /firstImageUrl/);
  });

  it('gets a trip by name or id, and says which trips exist when it is not found', async () => {
    const { trip } = await seed();
    const byName = JSON.parse((await callTool('get_trip', { trip: 'coast weekend' })).text);
    assert.equal(byName.id, trip.id);
    assert.deepEqual(
      byName.days[0].stops.map((s: { name: string }) => s.name),
      ['Old Lighthouse'],
    );
    const byId = JSON.parse((await callTool('get_trip', { trip: trip.id })).text);
    assert.equal(byId.name, 'Coast Weekend');

    const missing = await callTool('get_trip', { trip: 'Nowhere' });
    assert.equal(missing.isError, true);
    assert.match(missing.text, /Coast Weekend/);
  });

  it('totals a trip, a day, and refuses a day outside the trip', async () => {
    const { trip } = await seed();
    const whole = JSON.parse((await callTool('trip_totals', { trip: trip.id })).text);
    // Two legs (home to the lighthouse and back) of the recorded route: 21451 m, 27 min each.
    assert.equal(whole.total.distanceMetres, 2 * 21451);
    assert.equal(whole.total.travelMinutes, 2 * 27);
    assert.equal(whole.total.stayMinutes, 120);
    assert.equal(whole.total.totalMinutes, 2 * 27 + 120);
    assert.equal(whole.total.missingLegs, 0);
    assert.equal(whole.days.length, 2);

    const day2 = JSON.parse(
      (await callTool('trip_totals', { trip: trip.id, day: '2026-09-06' })).text,
    );
    assert.equal(day2.days.length, 1);
    assert.equal(day2.total.stayMinutes, 0);

    const bad = await callTool('trip_totals', { trip: trip.id, day: '2027-01-01' });
    assert.equal(bad.isError, true);
  });

  it('never answers the private notes of a place (F-008-T07)', async () => {
    const { trip } = await seed();
    for (const [tool, args] of [
      ['list_places', {}],
      ['get_trip', { trip: trip.id }],
      ['trip_totals', { trip: trip.id }],
    ] as const) {
      const { text } = await callTool(tool, args);
      assert.doesNotMatch(text, /Spare key|blue pot|privateNotes/, tool);
    }
  });

  it('refuses unknown tools and methods, non-POST and non-JSON requests', async () => {
    assert.equal((await rpc('tools/call', { name: 'delete_place' })).error?.code, -32602);
    assert.equal((await rpc('resources/list')).error?.code, -32601);
    assert.equal((await fetch(server.url + '/mcp')).status, 405);
    const plain = await fetch(server.url + '/mcp', { method: 'POST', body: '{}' });
    assert.equal(plain.status, 415);
  });
});

// F-011-T04: bounded, deduplicated leg routing and clear tool errors (review of F-011-T01).
describe('MCP trip_totals routing and errors (F-011-T04)', () => {
  let dataDir: string;
  let server: RunningServer;
  let id = 0;
  let fetches: string[];
  let inFlight: number;
  let maxInFlight: number;
  /** A route request whose URL contains this text fails with a 500. */
  let failOn: string | null;

  const api = (path: string, body: unknown, method = 'POST') =>
    fetch(server.url + path, {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  const callTool = async (name: string, args: unknown) => {
    const res = await api('/mcp', {
      jsonrpc: '2.0',
      id: ++id,
      method: 'tools/call',
      params: { name, arguments: args },
    });
    const { result } = (await res.json()) as {
      result: { isError?: boolean; content: { text: string }[] };
    };
    return { isError: result.isError === true, text: result.content[0]!.text };
  };
  const start = async (osrmBaseUrl: string | null) => {
    dataDir = join(mkdtempSync(join(tmpdir(), 'hobo-mcp-')), 'data');
    server = await startServer({
      host: '127.0.0.1',
      port: 0,
      dataDir,
      mapProvider: 'osrm',
      osrmBaseUrl,
      fetchImpl: async (input) => {
        const url = String(input);
        fetches.push(url);
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 5));
        inFlight--;
        if (failOn && url.includes(failOn)) return new Response('{}', { status: 500 });
        return new Response(routeFixture, { headers: { 'content-type': 'application/json' } });
      },
    });
  };
  const place = async (name: string, lat: number) =>
    (await (await api('/api/places', { name, location: { lat, lng: 9.5 } })).json()) as Place;
  const trip = async (name: string, days: { date: string; stops: string[] }[]) =>
    (await (
      await api('/api/trips', {
        name,
        startDate: days[0]!.date,
        endDate: days[days.length - 1]!.date,
        from: { name: 'Harbour Base', location: { lat: 45.1, lng: 9.1 } },
        to: { name: 'Harbour Base', location: { lat: 45.1, lng: 9.1 } },
        days,
      })
    ).json()) as Trip;

  beforeEach(() => {
    fetches = [];
    inFlight = 0;
    maxInFlight = 0;
    failOn = null;
  });
  afterEach(async () => {
    await server.close();
    rmSync(join(dataDir, '..'), { recursive: true, force: true });
  });

  it('routes only the legs of the day asked for', async () => {
    await start('http://osrm.test');
    const a = await place('Pine Ridge', 45.3);
    const b = await place('Salt Flats', 45.4);
    const t = await trip('Ridge Run', [
      { date: '2026-09-05', stops: [a.id] },
      { date: '2026-09-06', stops: [b.id] },
    ]);
    const day2 = JSON.parse(
      (await callTool('trip_totals', { trip: t.id, day: '2026-09-06' })).text,
    );
    // Day 2 has Pine Ridge → Salt Flats and Salt Flats → home; the leg from home is day 1's.
    assert.equal(day2.total.distanceMetres, 2 * 21451);
    assert.equal(fetches.length, 2);
  });

  it('routes and exports a trip from where its saved start and home are now (B-007)', async () => {
    await start('http://osrm.test');
    const camp = await place('Base Camp', 45.1);
    const lodge = await place('Cedar Lodge', 45.2);
    const stop = await place('Pine Ridge', 45.3);
    const endpoint = (p: Place) => ({ name: p.name, location: p.location, placeId: p.id });
    await api('/api/settings', { home: endpoint(lodge) }, 'PATCH');
    const created = (await (
      await api('/api/trips', {
        name: 'Ridge Run',
        startDate: '2026-09-05',
        endDate: '2026-09-05',
        from: endpoint(camp),
        days: [{ date: '2026-09-05', stops: [stop.id] }],
      })
    ).json()) as Trip;
    const newCamp = { lat: 46.5, lng: 11.3 };
    const newLodge = { lat: 46.6, lng: 11.4 };
    await api(`/api/places/${camp.id}`, { location: newCamp }, 'PATCH');
    await api(`/api/places/${lodge.id}`, { location: newLodge }, 'PATCH');

    const get = async (path: string) => (await fetch(server.url + path)).json();
    const saved = (await get(`/api/trips/${created.id}`)) as Trip;
    assert.deepEqual([saved.from?.location, saved.to?.location], [newCamp, newLodge]);
    assert.deepEqual(((await get('/api/settings')) as HoboSettings).home?.location, newLodge);
    assert.deepEqual(
      buildTripExport(saved, [stop]).points.map((point) => point.location),
      [newCamp, stop.location, newLodge],
    );
    await callTool('trip_totals', { trip: created.id });
    assert.deepEqual(fetches.map((url) => new URL(url).pathname.split('/').pop()).sort(), [
      '11.300000,46.500000;9.500000,45.300000',
      '9.500000,45.300000;11.400000,46.600000',
    ]);
  });

  it('asks once for a repeated point pair and caps the requests in flight', async () => {
    await start('http://osrm.test');
    const a = await place('Pine Ridge', 45.3);
    const b = await place('Salt Flats', 45.4);
    const more = await Promise.all(
      ['C', 'D', 'E', 'F', 'G', 'H'].map((n, i) => place(`Stop ${n}`, 46 + i / 10)),
    );
    const t = await trip('Back And Forth', [
      { date: '2026-09-05', stops: [a.id, b.id, a.id, b.id] },
      { date: '2026-09-06', stops: more.map((p) => p.id) },
    ]);
    const whole = JSON.parse((await callTool('trip_totals', { trip: t.id })).text);
    // Legs: home→A, A→B, B→A, A→B (again), B→C, C→D … G→H, H→home: 11 legs, 10 distinct pairs.
    assert.equal(whole.total.missingLegs, 0);
    assert.equal(whole.total.distanceMetres, 11 * 21451);
    assert.equal(fetches.length, 10);
    assert.ok(maxInFlight <= 4, `at most 4 requests at once, saw ${maxInFlight}`);
  });

  it('answers a second call from the leg cache', async () => {
    await start('http://osrm.test');
    const a = await place('Pine Ridge', 45.3);
    const t = await trip('Ridge Run', [{ date: '2026-09-05', stops: [a.id] }]);
    await callTool('trip_totals', { trip: t.id });
    const first = fetches.length;
    const again = JSON.parse((await callTool('trip_totals', { trip: t.id })).text);
    assert.equal(again.total.distanceMetres, 2 * 21451);
    assert.equal(fetches.length, first);
  });

  it('names the provider error when routing is not configured', async () => {
    await start(null);
    const a = await place('Pine Ridge', 45.3);
    const t = await trip('Ridge Run', [{ date: '2026-09-05', stops: [a.id] }]);
    const answer = JSON.parse((await callTool('trip_totals', { trip: t.id })).text);
    assert.equal(answer.total.missingLegs, 2);
    assert.equal(answer.providerError.code, 'missing_key');
    assert.match(answer.providerError.message, /osrmBaseUrl/);
  });

  it('counts a failing leg as missing and says why', async () => {
    await start('http://osrm.test');
    const a = await place('Pine Ridge', 45.3);
    const t = await trip('Ridge Run', [{ date: '2026-09-05', stops: [a.id] }]);
    failOn = '9.100000,45.100000;9.500000,45.300000'; // home → Pine Ridge, as OSRM's lng,lat pairs
    const answer = JSON.parse((await callTool('trip_totals', { trip: t.id })).text);
    assert.equal(answer.total.missingLegs, 1);
    assert.equal(answer.total.distanceMetres, 21451);
    assert.equal(typeof answer.providerError.code, 'string');
  });

  it('refuses a part of a name that matches two trips, and lists them', async () => {
    await start('http://osrm.test');
    await trip('Coast Weekend', [{ date: '2026-09-05', stops: [] }]);
    await trip('Coast Loop', [{ date: '2026-09-05', stops: [] }]);
    const both = await callTool('get_trip', { trip: 'coast' });
    assert.equal(both.isError, true);
    assert.match(both.text, /Coast Weekend/);
    assert.match(both.text, /Coast Loop/);
    const exact = await callTool('get_trip', { trip: 'coast loop' });
    assert.equal(exact.isError, false);
  });

  it('refuses wrong argument types and a day that is not YYYY-MM-DD', async () => {
    await start('http://osrm.test');
    const t = await trip('Ridge Run', [{ date: '2026-09-05', stops: [] }]);
    const notText = await callTool('get_trip', { trip: 5 });
    assert.equal(notText.isError, true);
    assert.match(notText.text, /trip must be a string/);
    const badFilter = await callTool('list_places', { category: ['food'] });
    assert.equal(badFilter.isError, true);
    assert.match(badFilter.text, /category must be a string/);
    const badDay = await callTool('trip_totals', { trip: t.id, day: '5 Sept' });
    assert.equal(badDay.isError, true);
    assert.match(badDay.text, /day must be a date as YYYY-MM-DD/);
  });

  it('refuses a request for another host name on /mcp (421)', async () => {
    await start('http://osrm.test');
    const { request } = await import('node:http');
    const status = await new Promise<number>((resolve, reject) => {
      const req = request(
        server.url + '/mcp',
        { method: 'POST', headers: { host: 'evil.example', 'content-type': 'application/json' } },
        (res) => {
          res.resume();
          resolve(res.statusCode ?? 0);
        },
      );
      req.on('error', reject);
      req.end(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }));
    });
    assert.equal(status, 421);
  });
});
