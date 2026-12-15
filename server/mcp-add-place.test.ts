import { strict as assert } from 'node:assert';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Place } from '../src/app/core/place.ts';
import type { Trip } from '../src/app/core/trip.ts';
import { startServer, type RunningServer } from './app.ts';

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
});
