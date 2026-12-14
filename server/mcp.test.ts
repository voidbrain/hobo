import { strict as assert } from 'node:assert';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Place } from '../src/app/core/place.ts';
import type { Trip } from '../src/app/core/trip.ts';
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

  async function seed() {
    const place = async (fields: object) =>
      (await (await api('/api/places', fields)).json()) as Place;
    const lighthouse = await place({
      name: 'Old Lighthouse',
      category: 'sight',
      tags: ['coast'],
      location: { lat: 45.22, lng: 9.25 },
      timeSpent: '2h',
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

  it('answers the handshake and lists the three read-only tools', async () => {
    const init = await rpc('initialize', { protocolVersion: '2025-06-18' });
    assert.equal(init.result.protocolVersion, '2025-06-18');
    assert.deepEqual(init.result.capabilities, { tools: {} });
    const note = await api('/mcp', { jsonrpc: '2.0', method: 'notifications/initialized' });
    assert.equal(note.status, 202);

    const { result } = await rpc('tools/list');
    const tools = result.tools;
    assert.deepEqual(
      tools.map((t) => t.name),
      ['list_places', 'get_trip', 'trip_totals'],
    );
    assert.ok(tools.every((t) => t.annotations.readOnlyHint));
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

  it('refuses unknown tools and methods, non-POST and non-JSON requests', async () => {
    assert.equal((await rpc('tools/call', { name: 'delete_place' })).error?.code, -32602);
    assert.equal((await rpc('resources/list')).error?.code, -32601);
    assert.equal((await fetch(server.url + '/mcp')).status, 405);
    const plain = await fetch(server.url + '/mcp', { method: 'POST', body: '{}' });
    assert.equal(plain.status, 415);
  });
});
