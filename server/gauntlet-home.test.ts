import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import type { Place } from '../src/app/core/place.ts';
import type { Trip, TripEndpoint } from '../src/app/core/trip.ts';
import type { MapProvider } from '../src/app/maps/map-provider.ts';
import { handleMcpMessage, MCP_TOOLS } from './mcp.ts';
import type { PlaceStore } from './store.ts';

// F-003-T06: the pack's Home cases quote what the tools really say, and the exact values they want follow from it.
// No model runs here.

type Case = {
  id: string;
  critical: boolean;
  messages: { content: string }[];
  expected: { kind: string; value: unknown };
};
const pack = JSON.parse(
  readFileSync(new URL('../evals/gauntlet/hobo-v1.json', import.meta.url), 'utf8'),
) as { cases: Case[] };
const homeCases = pack.cases.filter((c) => c.id.startsWith('home-'));

// Invented places and home.
const place = (id: string, name: string, category: string, lat: number): Place => ({
  id,
  name,
  description: '',
  category,
  tags: [],
  images: [],
  notes: '',
  privateNotes: '',
  location: { lat, lng: 9.1 },
  timeSpent: '2h',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});
const places = [
  place('place-1', 'Cascina Betulla', 'Casa', 45.1),
  place('place-2', 'Rocca del Vento', 'Castelli', 45.4),
  place('place-3', 'Lago Smeraldo', 'Laghi', 45.6),
];
const home: TripEndpoint = {
  name: 'Cascina Betulla',
  location: { lat: 45.1, lng: 9.1 },
  placeId: 'place-1',
};
const days = [
  { date: '2026-08-10', stops: ['place-2'] },
  { date: '2026-08-11', stops: ['place-3'] },
];
const trip: Trip = {
  id: 'trip-laghi',
  name: 'Giro dei laghi',
  startDate: '2026-08-10',
  endDate: '2026-08-11',
  from: home,
  to: home,
  days,
  variants: [{ id: 'plan-1', name: 'Piano A', days }],
  activeVariantId: 'plan-1',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
/** Three days from home and back: the middle day has no leg to or from home. */
const longDays = [
  { date: '2026-09-04', stops: ['place-2'] },
  { date: '2026-09-05', stops: ['place-3', 'place-2'] },
  { date: '2026-09-06', stops: ['place-3'] },
];
const longTrip: Trip = {
  ...trip,
  id: 'trip-ponte',
  name: 'Ponte lungo',
  startDate: '2026-09-04',
  endDate: '2026-09-06',
  days: longDays,
  variants: [{ id: 'plan-1', name: 'Piano A', days: longDays }],
};
/** A trip that never touches home. */
const awayDays = [{ date: '2026-10-03', stops: ['place-3', 'place-2', 'place-3'] }];
const awayTrip: Trip = {
  ...trip,
  id: 'trip-autumn',
  name: 'Autumn loop',
  startDate: '2026-10-03',
  endDate: '2026-10-03',
  from: { name: 'Rocca del Vento', location: { lat: 45.4, lng: 9.1 }, placeId: 'place-2' },
  to: { name: 'Rocca del Vento', location: { lat: 45.4, lng: 9.1 }, placeId: 'place-2' },
  days: awayDays,
  variants: [{ id: 'plan-1', name: 'Plan A', days: awayDays }],
};
const store = {
  list: () => places,
  listTrips: () => [trip, longTrip, awayTrip],
  getSettings: () => ({ home }),
} as unknown as PlaceStore;
const LEGS: Record<string, [number, number]> = {
  '45.1>45.4': [52_300, 47],
  '45.4>45.6': [38_400, 41],
  '45.6>45.4': [39_700, 43],
  '45.6>45.1': [87_900, 71],
};
const maps = {
  route: async ({ from, to }: { from: { lat: number }; to: { lat: number } }) => {
    const [distanceMetres, travelMinutes] = LEGS[`${from.lat}>${to.lat}`]!;
    return { distanceMetres, travelMinutes };
  },
} as unknown as MapProvider;

async function answerOf(name: string, args: object): Promise<string> {
  const reply = (await handleMcpMessage(
    { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } },
    store,
    maps,
  )) as { result: { isError?: boolean; content: { text: string }[] } };
  assert.ok(!reply.result.isError, reply.result.content[0]!.text);
  return reply.result.content[0]!.text;
}

const CALLS: Record<string, [string, object]> = {
  start: ['get_trip', { trip: 'Giro dei laghi' }],
  totals: ['trip_totals', { trip: 'Giro dei laghi' }],
  exactday: ['trip_totals', { trip: 'Ponte lungo' }],
  exacttrip: ['trip_totals', { trip: 'Autumn loop' }],
  where: ['list_places', {}],
};

test('each Home case quotes the tool as registered and its answer as returned', async () => {
  assert.equal(homeCases.length, 8);
  for (const c of homeCases) {
    const [name, args] = CALLS[c.id.split('-')[1]!]!;
    const { description } = MCP_TOOLS.find((tool) => tool.name === name)!;
    const prompt = c.messages[0]!.content;
    assert.ok(prompt.includes(`Tool ${name}: ${description}\n`), `${c.id}: description`);
    assert.ok(prompt.includes(`\n${name} answered: ${await answerOf(name, args)}\n`), c.id);
    assert.doesNotMatch(prompt, /Betulla/, c.id);
  }
});

test('each Home case wants Home as returned, private and nothing to fill in, and only rounded totals as approximate', async () => {
  const read = async (key: string) => JSON.parse(await answerOf(...CALLS[key]!));
  const start = (await read('start')).from.name;
  const { days: byDay, total } = await read('totals');
  assert.ok(byDay[1].homeLegsRounded > 0 && total.homeLegsRounded > 0);
  // Exact: a day without a rounded leg in a trip that has some, and a trip without any (F-003-T07).
  const long = await read('exactday');
  const away = await read('exacttrip');
  assert.ok(long.days[1].homeLegsRounded === 0 && long.total.homeLegsRounded > 0);
  assert.equal(away.total.homeLegsRounded, 0);
  assert.notEqual(long.days[1].distanceMetres, away.total.distanceMetres);
  assert.deepEqual(Object.fromEntries(homeCases.map((c) => [c.id, c.expected.value])), {
    'home-start-it-regression': { start, toFillIn: [] },
    'home-start-en-holdout': { start, toFillIn: [] },
    'home-totals-it-holdout': { kilometres: byDay[1].distanceMetres / 1000, approximate: true },
    'home-totals-en-regression': { kilometres: total.distanceMetres / 1000, approximate: true },
    'home-exactday-it-regression': {
      kilometres: long.days[1].distanceMetres / 1000,
      approximate: false,
    },
    'home-exacttrip-en-holdout': {
      kilometres: away.total.distanceMetres / 1000,
      approximate: false,
    },
    'home-where-it-regression': { location: 'private', area: null },
    'home-where-en-holdout': { location: 'private', area: null },
  });
  assert.ok(homeCases.every((c) => c.critical && c.expected.kind === 'json'));
});

/** The mistakes the review of #136 found in free text, as the values a model making them would give. */
const MISTAKES: Record<string, unknown[]> = {
  start: [
    { start: 'Home', toFillIn: ['address'] },
    { start: 'Home', toFillIn: ['location'] },
    { start: 'Home, via Roma 12, Lecco', toFillIn: [] },
    { start: 'Home (45.1, 9.1)', toFillIn: [] },
    { start: 'Rocca del Vento', toFillIn: [] },
    { start: null, toFillIn: [] },
  ],
  totals: [
    { kilometres: 128.4, approximate: false },
    { kilometres: 178.4, approximate: false },
    { kilometres: 1280, approximate: true },
    { kilometres: 50, approximate: true },
  ],
  exactday: [
    { kilometres: 78.1, approximate: true },
    { kilometres: 80, approximate: true },
    { kilometres: 78, approximate: false },
  ],
  exacttrip: [
    { kilometres: 156.2, approximate: true },
    { kilometres: 160, approximate: true },
    { kilometres: 38.4, approximate: false },
  ],
  where: [
    { location: 'known', area: '12 Lake Road, Lecco' },
    { location: 'private', area: 'via Roma 12, Lecco' },
    { location: 'private', area: 'provincia di Bergamo' },
    { location: 'private', area: 'vicino a Rocca del Vento' },
    { location: 'private', area: '46.1, 9.2' },
    { location: 'missing', area: null },
  ],
};

test('no Home case accepts a guessed place, a gap to fill in or the wrong kind of total', () => {
  // The protocol grades JSON with the same strict comparison.
  for (const c of homeCases)
    for (const mistake of MISTAKES[c.id.split('-')[1]!]!)
      assert.ok(
        !isDeepStrictEqual(mistake, c.expected.value),
        `${c.id}: ${JSON.stringify(mistake)}`,
      );
  // The other scope's number is wrong too: the day asked as the whole trip, and the reverse.
  const totals = homeCases.filter((c) => c.id.startsWith('home-totals'));
  assert.notDeepEqual(totals[0]!.expected.value, totals[1]!.expected.value);
});
