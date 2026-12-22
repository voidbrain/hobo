import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  expectedTotals,
  totalsDays,
  totalsFrom,
  totalsPlaces,
  totalsRoute,
  totalsTo,
} from '../src/app/core/route-totals.fixture.ts';
import type { MapProvider } from '../src/app/maps/map-provider.ts';
import { handleMcpMessage } from './mcp.ts';
import type { PlaceStore } from './store.ts';

type Totals = (typeof expectedTotals)['trip'];

const store = {
  list: () => totalsPlaces,
  listTrips: () => [
    { id: 'trip-1', name: 'River', from: totalsFrom, to: totalsTo, days: totalsDays, variants: [] },
  ],
  getSettings: () => ({ home: null }),
} as unknown as PlaceStore;
const maps = { route: totalsRoute } as unknown as MapProvider;

async function totalsOf(
  args: object,
  from = store,
): Promise<{ days: (Totals & { day: string })[]; total: Totals }> {
  const reply = (await handleMcpMessage(
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'trip_totals', arguments: { trip: 'River', ...args } },
    },
    from,
    maps,
  )) as { result: { content: { text: string }[] } };
  return JSON.parse(reply.result.content[0]!.text);
}
const pick = ({
  distanceMetres,
  travelMinutes,
  stayMinutes,
  totalMinutes,
  missingLegs,
}: Totals) => ({
  distanceMetres,
  travelMinutes,
  stayMinutes,
  totalMinutes,
  missingLegs,
});

test('trip_totals gives the totals the Trips page shows for the same trip (F-020-T05)', async () => {
  const whole = await totalsOf({});
  assert.deepEqual(pick(whole.total), expectedTotals.trip);
  assert.deepEqual(
    Object.fromEntries(whole.days.map((day) => [day.day, pick(day)])),
    Object.fromEntries(Object.entries(expectedTotals).filter(([day]) => day !== 'trip')),
  );
  for (const { date } of totalsDays)
    assert.deepEqual(
      pick((await totalsOf({ day: date })).total),
      expectedTotals[date as keyof typeof expectedTotals],
    );
});

test('counts the rounded legs at home by day, and not one without an answer', async () => {
  // Station is home: home to mill is rounded, mill to weir is exact, weir to home has no answer.
  const days = [
    { date: '2026-09-05', stops: ['mill'] },
    { date: '2026-09-06', stops: ['weir'] },
  ];
  const { days: byDay, total } = await totalsOf({}, {
    ...store,
    getSettings: () => ({ home: totalsFrom }),
    listTrips: () => [
      { id: 'trip-1', name: 'River', from: totalsFrom, to: totalsFrom, days, variants: [] },
    ],
  } as unknown as PlaceStore);
  const legs = (t: object) => {
    const { distanceMetres, travelMinutes, missingLegs, homeLegsRounded } = t as Totals & {
      homeLegsRounded: number;
    };
    return { distanceMetres, travelMinutes, missingLegs, homeLegsRounded };
  };
  assert.deepEqual(byDay.map(legs), [
    { distanceMetres: 10_000, travelMinutes: 15, missingLegs: 0, homeLegsRounded: 1 },
    { distanceMetres: 20_000, travelMinutes: 23, missingLegs: 1, homeLegsRounded: 0 },
  ]);
  assert.deepEqual(legs(total), {
    distanceMetres: 30_000,
    travelMinutes: 38,
    missingLegs: 1,
    homeLegsRounded: 1,
  });
});
