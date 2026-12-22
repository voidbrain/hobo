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
): Promise<{ days: (Totals & { day: string })[]; total: Totals }> {
  const reply = (await handleMcpMessage(
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'trip_totals', arguments: { trip: 'River', ...args } },
    },
    store,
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
