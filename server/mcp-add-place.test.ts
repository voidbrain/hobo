import { strict as assert } from 'node:assert';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Place } from '../src/app/core/place.ts';
import type { Trip } from '../src/app/core/trip.ts';
import { startServer, type RunningServer } from './app.ts';
import { handleMcpMessage } from './mcp.ts';
import { openPlaceStore } from './store.ts';
import type { MapProvider } from '../src/app/maps/map-provider.ts';

// Invented places and trips only (AGENTS.md Privacy); place search answers from the Nominatim fixture.
const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const searchFixture = readFileSync(join(FIXTURES, 'nominatim/search.json'), 'utf8');

describe('hobo_find_place and hobo_add_place_to_trip (F-018-T02)', () => {
  let dataDir: string;
  let server: RunningServer;
  let id = 0;
  let geocodeStatus = 200;

  beforeEach(async () => {
    geocodeStatus = 200;
    dataDir = join(mkdtempSync(join(tmpdir(), 'hobo-add-place-')), 'data');
    server = await startServer({
      host: '127.0.0.1',
      port: 0,
      dataDir,
      mapProvider: 'osrm',
      osrmBaseUrl: 'http://osrm.test',
      nominatimBaseUrl: 'http://nominatim.test',
      fetchImpl: async () =>
        new Response(geocodeStatus === 200 ? searchFixture : '{}', {
          status: geocodeStatus,
          headers: { 'content-type': 'application/json' },
        }),
    });
  });
  afterEach(async () => {
    await server.close();
    rmSync(join(dataDir, '..'), { recursive: true, force: true });
  });

  const post = (path: string, body: unknown) =>
    fetch(server.url + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  const call = async (name: string, args: unknown) => {
    const res = await post('/mcp', {
      jsonrpc: '2.0',
      id: ++id,
      method: 'tools/call',
      params: { name, arguments: args },
    });
    assert.equal(res.status, 200);
    const { result } = (await res.json()) as {
      result: { isError?: boolean; content: { text: string }[] };
    };
    return { isError: result.isError === true, text: result.content[0]!.text };
  };
  const trip = async () =>
    (await (
      await post('/api/trips', {
        name: 'Agosto in Montagna',
        startDate: '2026-08-10',
        endDate: '2026-08-12',
        days: [
          { date: '2026-08-10', stops: [] },
          { date: '2026-08-11', stops: [] },
          { date: '2026-08-12', stops: [] },
        ],
      })
    ).json()) as Trip;
  const readTrip = async (tripId: string) =>
    (await (await fetch(`${server.url}/api/trips/${tripId}`)).json()) as Trip;
  const places = async () => (await (await fetch(`${server.url}/api/places`)).json()) as Place[];

  it('finds several candidates for an ambiguous name, so NERV asks which one', async () => {
    const found = await call('hobo_find_place', { query: 'Square', limit: 5 });
    assert.equal(found.isError, false, found.text);
    assert.deepEqual(JSON.parse(found.text).candidates, [
      {
        name: 'Harbour Quay',
        address: 'Harbour Quay, Portwind, Coast Shire, Inventedland',
        lat: 45.1,
        lon: 9.1,
        providerId: null,
      },
      {
        name: 'Clocktower Square',
        address: 'Clocktower Square, Millhaven, Inland Vale, Inventedland',
        lat: 45.22,
        lon: 9.25,
        providerId: null,
      },
    ]);
    assert.deepEqual(await call('hobo_find_place', { query: ' ' }), {
      isError: true,
      text: 'query: 1 to 200 characters',
    });
    assert.deepEqual(await call('hobo_find_place', { query: 'Quay', limit: 11 }), {
      isError: true,
      text: 'limit: a whole number from 1 to 10',
    });
  });

  it('a full name two trips share is refused by every tool, nothing is written, and the trips are told apart (B-026)', async () => {
    const make = (startDate: string) =>
      post('/api/trips', {
        name: 'Agosto',
        startDate,
        endDate: startDate,
        days: [{ date: startDate, stops: [] }],
      }).then((r) => r.json() as Promise<Trip>);
    const older = await make('2025-08-01');
    const newer = await make('2026-08-01');
    const candidate = { name: 'Harbour Quay', lat: 45.1, lon: 9.1 };
    const refusals = [
      await call('get_trip', { trip: 'agosto' }),
      await call('trip_totals', { trip: 'Agosto' }),
      await call('hobo_add_place_to_trip', { tripId: 'Agosto', candidate, requestId: 'dup-1' }),
    ];
    for (const refused of refusals) {
      assert.equal(refused.isError, true, refused.text);
      for (const part of [older.id, newer.id, '2025-08-01', '2026-08-01'])
        assert.ok(refused.text.includes(part), `${part} in ${refused.text}`);
    }
    assert.equal((await readTrip(older.id)).days[0]!.stops.length, 0);
    assert.equal((await readTrip(newer.id)).days[0]!.stops.length, 0);
    assert.equal((await places()).length, 0);
    const byId = await call('get_trip', { trip: newer.id });
    assert.equal(byId.isError, false, byId.text);
    assert.equal(JSON.parse(byId.text).id, newer.id);
  });

  it('a write from a page that read the trip before a stop was added is refused, and the stop stays (B-020)', async () => {
    const opened = await trip();
    const [candidate] = JSON.parse((await call('hobo_find_place', { query: 'Quay' })).text)
      .candidates as object[];
    const added = await call('hobo_add_place_to_trip', {
      tripId: opened.id,
      candidate,
      requestId: 'add-quay-stale',
    });
    assert.equal(added.isError, false, added.text);
    const now = await readTrip(opened.id);
    const write = (path: string, method: string, seen: string, body?: object) =>
      fetch(`${server.url}/api/trips/${opened.id}${path}`, {
        method,
        headers: { 'content-type': 'application/json', 'if-match': `"${seen}"` },
        body: body && JSON.stringify(body),
      });
    const variant = opened.activeVariantId;
    const writes: [string, string, object?][] = [
      ['', 'PATCH', { name: 'Agosto', days: opened.days }],
      ['/variants', 'POST', { from: variant }],
      [`/variants/${variant}`, 'PATCH', { active: true }],
      [`/variants/${variant}`, 'DELETE'],
    ];
    for (const [path, method, body] of writes) {
      const res = await write(path, method, opened.updatedAt, body);
      assert.equal(res.status, 412, `${method} ${path}`);
      assert.deepEqual(await res.json(), {
        errors: ['this trip was changed after it was read: read it again'],
      });
    }
    assert.deepEqual(await readTrip(opened.id), now);
    assert.equal((await write('', 'PATCH', now.updatedAt, { name: 'Agosto' })).status, 200);
  });

  it('answers providerError, not a tool error, when the geocoder fails', async () => {
    geocodeStatus = 503;
    const found = await call('hobo_find_place', { query: 'Harbour Quay' });
    assert.equal(found.isError, false, found.text);
    const answer = JSON.parse(found.text) as { candidates: unknown[]; providerError: object };
    assert.deepEqual(answer.candidates, []);
    assert.ok(answer.providerError);
  });

  it('adds a found candidate as a new place to a named day, and a repeated requestId writes once', async () => {
    const { id: tripId } = await trip();
    const [candidate] = JSON.parse((await call('hobo_find_place', { query: 'Quay' })).text)
      .candidates as object[];
    const args = { tripId: 'agosto', candidate, day: '2026-08-11', requestId: 'add-quay-1' };
    const first = await call('hobo_add_place_to_trip', args);
    assert.equal(first.isError, false, first.text);
    const answer = JSON.parse(first.text) as { placeId: string };
    assert.equal(answer.placeId.length > 0, true);
    assert.deepEqual(JSON.parse(first.text), {
      tripId,
      placeId: answer.placeId,
      placeCreated: true,
      day: '2026-08-11',
      position: 1,
    });

    const repeat = await call('hobo_add_place_to_trip', { ...args, day: '2026-08-10' });
    assert.deepEqual(JSON.parse(repeat.text), JSON.parse(first.text));
    const saved = await places();
    assert.equal(saved.length, 1);
    assert.equal(saved[0]!.name, 'Harbour Quay');
    assert.deepEqual(saved[0]!.location, { lat: 45.1, lng: 9.1 });
    const after = await readTrip(tripId);
    assert.deepEqual(
      after.days.map((d) => d.stops),
      [[], [answer.placeId], []],
    );
    assert.deepEqual(after.variants[0]!.days, after.days);
  });

  it('appends a saved place to the last day by default', async () => {
    const { id: tripId } = await trip();
    const lodge = (await (await post('/api/places', { name: 'Pine Lodge' })).json()) as Place;
    const added = await call('hobo_add_place_to_trip', {
      tripId,
      placeId: lodge.id,
      requestId: 'add-lodge',
    });
    assert.deepEqual(JSON.parse(added.text), {
      tripId,
      placeId: lodge.id,
      placeCreated: false,
      day: '2026-08-12',
      position: 1,
    });
    const again = await call('hobo_add_place_to_trip', {
      tripId,
      placeId: lodge.id,
      requestId: 'add-lodge-2',
    });
    assert.equal(JSON.parse(again.text).position, 2);
    assert.equal((await places()).length, 1);
  });

  it('refuses an unknown trip or day with the reason, writes nothing and keeps the requestId free', async () => {
    const { id: tripId } = await trip();
    const candidate = { name: 'Harbour Quay', lat: 45.1, lon: 9.1 };
    assert.deepEqual(
      await call('hobo_add_place_to_trip', { tripId: 'Inverno', candidate, requestId: 'r1' }),
      { isError: true, text: 'tripId: no such trip: Inverno. Trips: Agosto in Montagna' },
    );
    assert.deepEqual(
      await call('hobo_add_place_to_trip', {
        tripId,
        candidate,
        day: '2026-09-01',
        requestId: 'r1',
      }),
      {
        isError: true,
        text: 'day: 2026-09-01 is not a day of Agosto in Montagna (2026-08-10 to 2026-08-12)',
      },
    );
    assert.deepEqual(
      await call('hobo_add_place_to_trip', { tripId, placeId: 'missing', requestId: 'r1' }),
      { isError: true, text: 'placeId: no saved place has this id' },
    );
    assert.deepEqual(
      await call('hobo_add_place_to_trip', { tripId, candidate, placeId: 'x', requestId: 'r1' }),
      { isError: true, text: 'candidate: give candidate or placeId, not both' },
    );
    assert.deepEqual(await call('hobo_add_place_to_trip', { tripId, requestId: 'r1' }), {
      isError: true,
      text: 'placeId: give candidate or placeId',
    });
    assert.deepEqual(
      await call('hobo_add_place_to_trip', {
        tripId,
        candidate: { ...candidate, lat: 91 },
        requestId: 'r1',
      }),
      { isError: true, text: 'candidate.lat: a number from -90 to 90' },
    );
    assert.deepEqual(await places(), []);
    assert.deepEqual(
      (await readTrip(tripId)).days.map((d) => d.stops),
      [[], [], []],
    );
    const later = await call('hobo_add_place_to_trip', { tripId, candidate, requestId: 'r1' });
    assert.equal(later.isError, false, later.text);
  });
  it('refuses an unknown argument by name, so a misspelled day never lands on the last day', async () => {
    const { id: tripId } = await trip();
    const candidate = { name: 'Harbour Quay', lat: 45.1, lon: 9.1 };
    assert.deepEqual(
      await call('hobo_add_place_to_trip', {
        tripId,
        candidate,
        dya: '2026-08-10',
        requestId: 'r-typo',
      }),
      { isError: true, text: 'dya: not an argument of hobo_add_place_to_trip' },
    );
    assert.deepEqual(await call('hobo_find_place', { query: 'Quay', limt: 2 }), {
      isError: true,
      text: 'limt: not an argument of hobo_find_place',
    });
    assert.deepEqual(await places(), []);
  });

  it('refuses every wrong argument with its field', async () => {
    const { id: tripId } = await trip();
    const candidate = { name: 'Harbour Quay', lat: 45.1, lon: 9.1 };
    const add = (args: object) =>
      call('hobo_add_place_to_trip', { tripId, candidate, requestId: 'r-bad', ...args });
    const refused = (text: string) => ({ isError: true, text });

    assert.deepEqual(await call('hobo_find_place', { query: 7 }), refused('query: give a string'));
    assert.deepEqual(
      await call('hobo_find_place', { query: 'q'.repeat(201) }),
      refused('query: 1 to 200 characters'),
    );
    assert.deepEqual(await add({ tripId: 3 }), refused('tripId: give a string'));
    assert.deepEqual(await add({ day: 20260810 }), refused('day: give a string'));
    assert.deepEqual(
      await add({ candidate: 'Harbour Quay' }),
      refused('candidate: give an object'),
    );
    assert.deepEqual(
      await add({ candidate: { ...candidate, colour: 'red' } }),
      refused('candidate.colour: not a field of candidate'),
    );
    assert.deepEqual(
      await add({ candidate: JSON.parse('{"name":"Quay","lat":1,"lon":1,"__proto__":{"x":1}}') }),
      refused('candidate.__proto__: not a field of candidate'),
    );
    assert.deepEqual(
      await add({ candidate: { ...candidate, lon: -180.5 } }),
      refused('candidate.lon: a number from -180 to 180'),
    );
    assert.deepEqual(
      await add({ candidate: { ...candidate, name: 'n'.repeat(201) } }),
      refused('candidate.name: 1 to 200 characters'),
    );
    assert.deepEqual(
      await add({ requestId: 'r'.repeat(101) }),
      refused('requestId: 1 to 100 characters'),
    );
    assert.deepEqual(
      await add({ candidate: { ...candidate, address: 5 } }),
      refused('candidate.address: give a string'),
    );
    assert.deepEqual(
      await add({ candidate: { ...candidate, providerId: 5 } }),
      refused('candidate.providerId: give a string'),
    );
    assert.deepEqual(await places(), []);
  });

  it('refuses a day that already has 100 stops', async () => {
    const lodge = (await (await post('/api/places', { name: 'Pine Lodge' })).json()) as Place;
    const full = (await (
      await post('/api/trips', {
        name: 'Full Day',
        startDate: '2026-08-10',
        endDate: '2026-08-10',
        days: [{ date: '2026-08-10', stops: Array.from({ length: 100 }, () => lodge.id) }],
      })
    ).json()) as Trip;
    assert.equal(full.days[0]!.stops.length, 100);
    assert.deepEqual(
      await call('hobo_add_place_to_trip', {
        tripId: full.id,
        placeId: lodge.id,
        requestId: 'r-full',
      }),
      { isError: true, text: 'day: 2026-08-10 already has 100 stops' },
    );
  });
});

describe('hobo_find_place when the place search throws (F-018-T02)', () => {
  it('says the place search failed, not a routing failure', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'hobo-find-fail-'));
    const store = openPlaceStore(join(dir, 'hobo.sqlite'));
    const maps = {
      geocode: async () => {
        throw new Error('socket closed');
      },
    } as unknown as MapProvider;
    try {
      const reply = (await handleMcpMessage(
        {
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name: 'hobo_find_place', arguments: { query: 'Harbour Quay' } },
        },
        store,
        maps,
      )) as { result: { isError?: boolean; content: { text: string }[] } };
      assert.equal(reply.result.isError, undefined);
      assert.deepEqual(JSON.parse(reply.result.content[0]!.text), {
        candidates: [],
        providerError: { code: 'upstream_error', message: 'The place search failed.' },
      });
    } finally {
      store.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
