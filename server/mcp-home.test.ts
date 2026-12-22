import { strict as assert } from 'node:assert';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { Place } from '../src/app/core/place.ts';
import type { HoboSettings, Trip } from '../src/app/core/trip.ts';
import { startServer, type RunningServer } from './app.ts';

// F-003-T05: the answering model learns that a trip starts at "Home", never where or what home is.
// Invented places only (AGENTS.md Privacy).
describe('MCP answers hide the home place (F-003-T05)', () => {
  let dataDir: string;
  let server: RunningServer;
  let metres: number;
  let failing: boolean;
  let home: Place;
  let quay: Place;
  let ridge: Place;

  const json = async <T>(path: string, method = 'GET', body?: unknown): Promise<T> => {
    const res = await fetch(server.url + path, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return (res.status === 204 ? undefined : await res.json()) as T;
  };
  const tool = async (name: string, args: unknown) => {
    const { result } = await json<{ result: { content: { text: string }[] } }>('/mcp', 'POST', {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: args },
    });
    return result.content[0]!.text;
  };
  const endpoint = (p: Place) => ({ name: p.name, location: p.location, placeId: p.id });
  const setHome = (value: object | null) =>
    json<HoboSettings>('/api/settings', 'PATCH', { home: value });
  const trip = (name: string, stops: string[], ends: object = {}) =>
    json<Trip>('/api/trips', 'POST', {
      name,
      startDate: '2026-09-05',
      endDate: '2026-09-05',
      days: [{ date: '2026-09-05', stops }],
      ...ends,
    });
  /** Anything that belongs to the home place itself. */
  const SECRET = /Willow|Blue door|45\.12|9\.34|Hideaway|hearth|front-door/;

  beforeEach(async () => {
    metres = 37_412;
    failing = false;
    dataDir = join(mkdtempSync(join(tmpdir(), 'hobo-mcp-home-')), 'data');
    server = await startServer({
      host: '127.0.0.1',
      port: 0,
      dataDir,
      mapProvider: 'osrm',
      osrmBaseUrl: 'http://osrm.test',
      fetchImpl: async () =>
        failing
          ? new Response('{}', { status: 500 })
          : new Response(
              JSON.stringify({
                code: 'Ok',
                routes: [
                  {
                    distance: metres,
                    duration: 41 * 60,
                    geometry: {
                      type: 'LineString',
                      coordinates: [
                        [9.3, 45.1],
                        [9.5, 45.3],
                      ],
                    },
                  },
                ],
              }),
              { headers: { 'content-type': 'application/json' } },
            ),
    });
    home = await json<Place>('/api/places', 'POST', {
      name: 'Willow House',
      description: 'Blue door',
      category: 'Hideaway',
      tags: ['hearth'],
      images: ['front-door.png'],
      timeSpent: '2h',
      location: { lat: 45.123456, lng: 9.345678 },
    });
    quay = await json<Place>('/api/places', 'POST', {
      name: 'Old Quay',
      location: { lat: 45.3, lng: 9.5 },
    });
    ridge = await json<Place>('/api/places', 'POST', {
      name: 'Pine Ridge',
      location: { lat: 45.4, lng: 9.6 },
    });
    await setHome(endpoint(home));
  });
  afterEach(async () => {
    await server.close();
    rmSync(join(dataDir, '..'), { recursive: true, force: true });
  });

  it('lists home only as Home, and other places as before', async () => {
    const text = await tool('list_places', {});
    assert.doesNotMatch(text, SECRET);
    const places = JSON.parse(text) as Record<string, unknown>[];
    assert.deepEqual(
      places.find((p) => p['id'] === home.id),
      {
        id: home.id,
        name: 'Home',
        description: '',
        category: null,
        tags: [],
        location: null,
        timeSpent: null,
        imageCount: 0,
        firstImageUrl: null,
        isHome: true,
      },
    );
    const other = places.find((p) => p['id'] === quay.id)!;
    assert.deepEqual(other['location'], quay.location);
    assert.equal('isHome' in other, false);
  });

  it('does not confirm a guess of the name, category or tag of home', async () => {
    for (const args of [{ query: 'willow' }, { category: 'Hideaway' }, { tag: 'hearth' }]) {
      assert.deepEqual(JSON.parse(await tool('list_places', args)), [], JSON.stringify(args));
    }
    const named = JSON.parse(await tool('list_places', { query: 'home' })) as Place[];
    assert.deepEqual(
      named.map((p) => p.id),
      [home.id],
    );
  });

  it('gives a trip that starts, stops and ends at home without its name or point', async () => {
    const saved = await trip('Quay Day', [quay.id, home.id]);
    assert.equal(saved.from?.name, 'Willow House', 'the page still has the real start');
    const text = await tool('get_trip', { trip: saved.id });
    assert.doesNotMatch(text, SECRET);
    const answer = JSON.parse(text) as {
      from: unknown;
      to: unknown;
      days: { stops: { name: string }[] }[];
    };
    const hidden = { name: 'Home', location: null, placeId: home.id, isHome: true };
    assert.deepEqual([answer.from, answer.to], [hidden, hidden]);
    assert.deepEqual(
      answer.days[0]!.stops.map((s) => s.name),
      ['Old Quay', 'Home'],
    );
  });

  it('hides a start at the home point that names no place, and one with only its name', async () => {
    const saved = await trip('Loose Ends', [quay.id], {
      from: { name: 'My door', location: home.location, placeId: null },
      to: { name: 'Willow House', location: null, placeId: null },
    });
    const text = await tool('get_trip', { trip: saved.id });
    assert.doesNotMatch(text, SECRET);
    assert.doesNotMatch(text, /My door/);
  });

  it('rounds each leg to or from home, never the other legs, and says so', async () => {
    const saved = await trip('Two Stops', [quay.id, ridge.id]);
    const { days, total } = JSON.parse(await tool('trip_totals', { trip: saved.id }));
    // Home to quay and ridge to home: 40 km and 45 min each; quay to ridge as routed.
    assert.equal(total.distanceMetres, 40_000 + 37_412 + 40_000);
    assert.equal(total.travelMinutes, 45 + 41 + 45);
    assert.equal(total.homeLegsRounded, 2);
    assert.equal(days[0].homeLegsRounded, 2);

    const away = await trip('Away', [ridge.id], { from: endpoint(quay), to: endpoint(quay) });
    const exact = JSON.parse(await tool('trip_totals', { trip: away.id }));
    assert.equal(exact.total.distanceMetres, 2 * 37_412);
    assert.equal(exact.total.homeLegsRounded, 0);
  });

  it('rounds the legs of every start it calls Home, also one some metres from the home point', async () => {
    const saved = await trip('Side Door', [quay.id, ridge.id], {
      from: { name: 'Willow House', location: { lat: 45.1238, lng: 9.3458 }, placeId: null },
      to: null,
    });
    const { from } = JSON.parse(await tool('get_trip', { trip: saved.id }));
    assert.equal(from.name, 'Home');
    const { total } = JSON.parse(await tool('trip_totals', { trip: saved.id }));
    assert.equal(total.distanceMetres, 40_000 + 37_412);
    assert.equal(total.travelMinutes, 45 + 41);
    assert.equal(total.homeLegsRounded, 1);
  });

  it('knows the name of home in other capitals and with extra spaces', async () => {
    const saved = await trip('Typed Start', [quay.id], {
      from: { name: 'willow   HOUSE', location: { lat: 45.1238, lng: 9.3458 }, placeId: null },
      to: { name: 'WILLOW HOUSE', location: null, placeId: null },
    });
    const text = await tool('get_trip', { trip: saved.id });
    assert.doesNotMatch(text, /willow|45\.12|9\.34/i);
    const { total } = JSON.parse(await tool('trip_totals', { trip: saved.id }));
    assert.equal(total.homeLegsRounded, 1);
  });

  it('hides a second saved place with the name of home, as a stop too', async () => {
    const twin = await json<Place>('/api/places', 'POST', {
      name: 'Willow house',
      description: 'Blue door',
      location: { lat: 45.1238, lng: 9.3458 },
    });
    const list = await tool('list_places', {});
    assert.doesNotMatch(list, /willow|Blue door|45\.12|9\.34/i);
    const saved = await trip('Twin Stop', [quay.id, twin.id, ridge.id], { from: null, to: null });
    const { days } = JSON.parse(await tool('get_trip', { trip: saved.id }));
    assert.equal(days[0].stops[1].name, 'Home');
    const { total } = JSON.parse(await tool('trip_totals', { trip: saved.id }));
    assert.equal(total.distanceMetres, 2 * 40_000);
    assert.equal(total.homeLegsRounded, 2);
  });

  it('hides a trip end whose saved place has the name of home now, whatever the trip was saved with', async () => {
    const gate = await json<Place>('/api/places', 'POST', {
      name: 'Side Gate',
      location: { lat: 45.1238, lng: 9.3458 },
    });
    const saved = await trip('Gate Day', [quay.id], { from: endpoint(gate), to: null });
    await json(`/api/places/${gate.id}`, 'PATCH', { name: 'Willow house' });
    const text = await tool('get_trip', { trip: saved.id });
    assert.doesNotMatch(text, /Side Gate|willow|45\.12|9\.34/i);
    const { total } = JSON.parse(await tool('trip_totals', { trip: saved.id }));
    assert.equal(total.distanceMetres, 40_000);
    assert.equal(total.homeLegsRounded, 1);
  });

  it('rounds a leg between two homes at different points, so a namesake cannot measure home', async () => {
    const probe = await json<Place>('/api/places', 'POST', {
      name: 'Willow House',
      location: { lat: 45.6, lng: 9.9 },
    });
    const saved = await trip('Probe', [probe.id]);
    const { total } = JSON.parse(await tool('trip_totals', { trip: saved.id }));
    assert.equal(total.distanceMetres, 2 * 40_000);
    assert.equal(total.homeLegsRounded, 2);
  });

  it('does not tell that a place is next to home', async () => {
    metres = 310;
    const saved = await trip('Next Door', [quay.id]);
    const { total } = JSON.parse(await tool('trip_totals', { trip: saved.id }));
    assert.equal(total.distanceMetres, 2 * 10_000);
  });

  it('counts home to home as no distance, and a failed leg without the point', async () => {
    const still = await trip('At Home', []);
    const none = JSON.parse(await tool('trip_totals', { trip: still.id }));
    assert.equal(none.total.distanceMetres, 0);
    failing = true;
    const saved = await trip('Quay Day', [quay.id]);
    const text = await tool('trip_totals', { trip: saved.id });
    assert.doesNotMatch(text, SECRET);
    assert.equal(JSON.parse(text).total.missingLegs, 2);
  });

  it('shows a place again once it stops being home, and leaves saved trips as they are', async () => {
    const saved = await trip('Quay Day', [quay.id]);
    await setHome(null);
    assert.deepEqual(await json<Trip>(`/api/trips/${saved.id}`), saved);
    const answer = JSON.parse(await tool('get_trip', { trip: saved.id }));
    assert.deepEqual(answer.from, endpoint(home));
    assert.match(await tool('list_places', { query: 'willow' }), /Willow House/);

    await setHome(endpoint(quay));
    assert.doesNotMatch(await tool('list_places', {}), /Old Quay/);
    assert.match(await tool('list_places', {}), /Willow House/);
  });

  it('keeps hiding home after its place is renamed, moved or deleted', async () => {
    const saved = await trip('Ridge Day', [ridge.id]);
    await json(`/api/places/${home.id}`, 'PATCH', { name: 'Willow Barn' });
    assert.equal((await json<HoboSettings>('/api/settings')).home?.name, 'Willow Barn');
    assert.doesNotMatch(await tool('get_trip', { trip: saved.id }), SECRET);
    await json(`/api/places/${home.id}`, 'PATCH', { location: { lat: 45.127, lng: 9.349 } });
    assert.doesNotMatch(await tool('get_trip', { trip: saved.id }), SECRET);
    assert.doesNotMatch(await tool('list_places', {}), SECRET);
    // Home cannot be deleted while a trip uses it: free it, then delete the place.
    await json(`/api/trips/${saved.id}`, 'PATCH', {
      from: { name: 'Willow Barn', location: { lat: 45.127, lng: 9.349 }, placeId: null },
      to: null,
    });
    await json(`/api/places/${home.id}`, 'DELETE');
    assert.notEqual((await json<HoboSettings>('/api/settings')).home, null);
    assert.doesNotMatch(await tool('get_trip', { trip: saved.id }), SECRET);
  });

  it('tells the model what Home means', async () => {
    const { result } = await json<{ result: { tools: { name: string; description: string }[] } }>(
      '/mcp',
      'POST',
      { jsonrpc: '2.0', id: 1, method: 'tools/list' },
    );
    for (const name of ['list_places', 'get_trip', 'trip_totals']) {
      assert.match(result.tools.find((t) => t.name === name)!.description, /Home/, name);
    }
  });
});
