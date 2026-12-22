import type { Place } from '../core/place';
import {
  expectedTotals,
  totalsDays,
  totalsFrom,
  totalsPlaces,
  totalsRoute,
  totalsTo,
} from '../core/route-totals.fixture';
import type { TripEndpoint } from '../core/trip';
import { createMemoryLegCache, cachedMapProvider, type MapProvider } from './map-provider';
import type { MatrixRequest, MatrixResult, RouteResult } from './map-provider';
import {
  fetchMatrixLegs,
  fetchTripLegs,
  summarizeTripLegs,
  tripLegSpecs,
  type LegMemo,
  type TripLeg,
} from './trip-legs';

const home: TripEndpoint = { name: 'Base', location: { lat: 45, lng: 12 }, placeId: null };
const place = (id: string, lat: number | null): Place =>
  ({
    id,
    name: id,
    location: lat === null ? null : { lat, lng: 12 },
  }) as Place;
const places = [place('a', 45.1), place('b', 45.2), place('c', 45.3), place('nowhere', null)];

const answer = (request: { from: { lat: number }; to: { lat: number } }): RouteResult =>
  ({
    distanceMetres: Math.round(Math.abs(request.to.lat - request.from.lat) * 100_000),
    travelMinutes: 10,
  }) as RouteResult;

describe('tripLegSpecs', () => {
  it('chains from, the stops of each day and to, the closing leg on the last day', () => {
    const specs = tripLegSpecs(
      home,
      home,
      [
        { date: 'd1', stops: ['a', 'b'] },
        { date: 'd2', stops: ['c'] },
      ],
      places,
    );
    expect(specs.map((s) => [s.day, s.fromName, s.toName])).toEqual([
      ['d1', 'Base', 'a'],
      ['d1', 'a', 'b'],
      ['d2', 'b', 'c'],
      ['d2', 'c', 'Base'],
    ]);
  });

  it('joins the located points around a stop with no location', () => {
    const specs = tripLegSpecs(home, null, [{ date: 'd1', stops: ['nowhere', 'a'] }], places);
    expect(specs.map((s) => [s.fromName, s.toName])).toEqual([['Base', 'a']]);
  });

  it('has no legs without days', () => {
    expect(tripLegSpecs(home, home, [], places)).toEqual([]);
  });
});

describe('fetchTripLegs', () => {
  it('fetches each leg once and refetches only the legs a changed stop touches', async () => {
    const route = vi.fn(async (request: Parameters<typeof answer>[0]) => answer(request));
    const memo: LegMemo = new Map();
    const before = tripLegSpecs(home, home, [{ date: 'd1', stops: ['a', 'b'] }], places);
    const first = await fetchTripLegs(before, route, memo);
    expect(route).toHaveBeenCalledTimes(3);
    expect(first.legs[0]!.metrics).toEqual({ distanceMetres: 10_000, travelMinutes: 10 });

    route.mockClear();
    const after = tripLegSpecs(home, home, [{ date: 'd1', stops: ['a', 'c'] }], places);
    await fetchTripLegs(after, route, memo);
    // Base→a is known; a→c and c→Base are new; b is gone.
    expect(route).toHaveBeenCalledTimes(2);
  });

  it('leaves a failed leg without metrics and retries it next time', async () => {
    const route = vi
      .fn()
      .mockRejectedValueOnce(new Error('quota'))
      .mockImplementation(async (r) => answer(r));
    const memo: LegMemo = new Map();
    const specs = tripLegSpecs(home, null, [{ date: 'd1', stops: ['a'] }], places);
    const failed = await fetchTripLegs(specs, route, memo);
    expect(failed.legs[0]!.metrics).toBeNull();
    expect(failed.failure).toBeInstanceOf(Error);
    const retried = await fetchTripLegs(specs, route, memo);
    expect(retried.legs[0]!.metrics).not.toBeNull();
  });

  it('asks the adapter cache first: the provider is called once for a repeated leg', async () => {
    const provider = {
      id: 'test',
      tiles: { urlTemplate: '', attribution: '', maxZoom: 1 },
      route: vi.fn(async (request) => ({ ...answer(request), geometry: [{ lat: 1, lng: 1 }] })),
    } as unknown as MapProvider;
    const cached = cachedMapProvider(provider, createMemoryLegCache());
    const specs = tripLegSpecs(home, null, [{ date: 'd1', stops: ['a'] }], places);
    await fetchTripLegs(specs, (r) => cached.route(r), new Map());
    await fetchTripLegs(specs, (r) => cached.route(r), new Map());
    expect(provider.route).toHaveBeenCalledTimes(1);
  });
});

describe('fetchTripLegs geometry', () => {
  it('keeps the route line of each leg for the map, also from the memo', async () => {
    const line = [
      { lat: 45, lng: 12 },
      { lat: 45.1, lng: 12 },
    ];
    const route = vi.fn(async (r: Parameters<typeof answer>[0]) => ({
      ...answer(r),
      geometry: line,
    }));
    const memo: LegMemo = new Map();
    const specs = tripLegSpecs(home, null, [{ date: 'd1', stops: ['a'] }], places);
    expect((await fetchTripLegs(specs, route, memo)).legs[0]!.geometry).toEqual(line);
    expect((await fetchTripLegs(specs, route, memo)).legs[0]!.geometry).toEqual(line);
    expect(route).toHaveBeenCalledTimes(1);
  });
});

describe('summarizeTripLegs', () => {
  const leg = (day: string, metrics: TripLeg['metrics']): TripLeg => ({
    day,
    fromName: 'x',
    toName: 'y',
    from: { lat: 0, lng: 0 },
    to: { lat: 1, lng: 1 },
    metrics,
    geometry: [],
  });
  const legs = [
    leg('d1', { distanceMetres: 10_000, travelMinutes: 15 }),
    leg('d1', { distanceMetres: 5_000, travelMinutes: 10 }),
    leg('d2', null),
  ];
  const days = [
    { date: 'd1', stops: ['a', 'nowhere'] },
    { date: 'd2', stops: ['b'] },
  ];
  const stays = [
    { ...place('a', 45.1), timeSpent: '2h' },
    { ...place('nowhere', null), timeSpent: 'half-day' },
    { ...place('b', 45.2), timeSpent: null },
  ] as Place[];

  it('sums the whole trip when no day is chosen: a stop with no location still has its time on site', () => {
    expect(summarizeTripLegs(legs, days, stays, [])).toEqual({
      distanceMetres: 15_000,
      travelMinutes: 25,
      stayMinutes: 360,
      totalMinutes: 385,
      missingLegs: 1,
      legs,
    });
  });

  it('sums only the days chosen', () => {
    expect(summarizeTripLegs(legs, days, stays, ['d2'])).toEqual({
      distanceMetres: 0,
      travelMinutes: 0,
      stayMinutes: 0,
      totalMinutes: 0,
      missingLegs: 1,
      legs: [legs[2]],
    });
  });
});

it('gives the Trips page the totals trip_totals gives NERV for the same trip (F-020-T05)', async () => {
  const specs = tripLegSpecs(totalsFrom, totalsTo, totalsDays, totalsPlaces);
  const { legs } = await fetchTripLegs(specs, totalsRoute, new Map());
  const totals = (shown: string[]) => {
    const { legs: _, ...sums } = summarizeTripLegs(legs, totalsDays, totalsPlaces, shown);
    return sums;
  };
  expect(totals([])).toEqual(expectedTotals.trip);
  for (const { date } of totalsDays)
    expect(totals([date])).toEqual(expectedTotals[date as keyof typeof expectedTotals]);
});

describe('fetchMatrixLegs (F-005-T02)', () => {
  it('asks one matrix call for the legs neither memo has, over their distinct points', async () => {
    const specs = tripLegSpecs(home, home, [{ date: 'd1', stops: ['a', 'b', 'c'] }], places);
    const known: LegMemo = new Map();
    await fetchTripLegs(specs.slice(0, 1), async (r) => answer(r), known);
    const matrix = vi.fn(
      async (request: MatrixRequest): Promise<MatrixResult> =>
        ({
          points: request.points,
          cells: request.points.flatMap((from, fromIndex) =>
            request.points.map((to, toIndex) => ({
              fromIndex,
              toIndex,
              ...answer({ from, to }),
            })),
          ),
        }) as unknown as MatrixResult,
    );
    const memo: LegMemo = new Map();

    await fetchMatrixLegs(specs, matrix, known, memo);

    expect(matrix).toHaveBeenCalledTimes(1);
    // Base -> a is known: the matrix covers a, b, c and Base once each.
    expect(matrix.mock.calls[0]![0].points.map((point) => point.lat)).toEqual([
      45.1, 45.2, 45.3, 45,
    ]);
    expect(memo.size).toBe(3);
    expect([...memo.values()].map((leg) => leg.metrics.distanceMetres)).toEqual([
      10_000, 10_000, 30_000,
    ]);

    await fetchMatrixLegs(specs, matrix, known, memo);
    expect(matrix).toHaveBeenCalledTimes(1);
  });
});
