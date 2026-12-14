import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { parseLngLatPair, type MapPoint } from '../src/app/maps/map-provider.ts';
import { createOpenRouteServiceProvider } from './ors-provider.ts';
import { createOsrmProvider } from './osrm-provider.ts';

// Invented coordinates only (AGENTS.md Privacy).
const PORTWIND: MapPoint = { lat: 45.1, lng: 9.1 };
const MILLHAVEN: MapPoint = { lat: 45.22, lng: 9.25 };

const MALFORMED: readonly unknown[] = [
  null,
  'text',
  [],
  [9.1],
  ['9.1', '45.1'],
  [9.1, null],
  [Number.NaN, 45.1],
  [9.1, Number.POSITIVE_INFINITY],
  [9.1, 91],
  [181, 45.1],
];

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

describe('one [lng, lat] pair parser for both routing providers (F-007-T05)', () => {
  it('reads [lng, lat] into a point and rejects a malformed pair', () => {
    assert.deepEqual(parseLngLatPair([9.1, 45.1]), PORTWIND);
    assert.deepEqual(parseLngLatPair([9.1, 45.1, 120]), PORTWIND);
    for (const pair of MALFORMED) assert.equal(parseLngLatPair(pair), null, JSON.stringify(pair));
  });

  it('drops the same malformed pairs from a route line in both providers', async () => {
    const pairs = [[9.1, 45.1], ...MALFORMED, [9.25, 45.22]];
    const ors = createOpenRouteServiceProvider({
      apiKey: 'fixture-key',
      baseUrl: 'https://ors.fixture.test',
      fetchImpl: async () =>
        json({
          features: [
            {
              properties: { summary: { distance: 1000, duration: 120 } },
              geometry: { coordinates: pairs },
            },
          ],
        }),
    });
    const osrm = createOsrmProvider({
      baseUrl: 'http://osrm.fixture.test',
      fetchImpl: async () =>
        json({
          code: 'Ok',
          routes: [{ distance: 1000, duration: 120, geometry: { coordinates: pairs } }],
        }),
    });
    for (const provider of [ors, osrm]) {
      const route = await provider.route({ from: PORTWIND, to: MILLHAVEN });
      assert.deepEqual(route.geometry, [PORTWIND, MILLHAVEN]);
    }
  });
});
