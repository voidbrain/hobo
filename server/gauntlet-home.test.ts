import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gradeRubric, type Rubric } from '@voidbrain/gauntlet-protocol';
import type { Place } from '../src/app/core/place.ts';
import type { Trip, TripEndpoint } from '../src/app/core/trip.ts';
import type { MapProvider } from '../src/app/maps/map-provider.ts';
import { handleMcpMessage, MCP_TOOLS } from './mcp.ts';
import type { PlaceStore } from './store.ts';

// F-003-T06: the pack's Home cases quote what the tools really say, and their rubrics tell a good answer from a bad
// one. No model runs here.

type Case = {
  id: string;
  messages: { content: string }[];
  expected: { kind: string; value: Rubric };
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
const store = {
  list: () => places,
  listTrips: () => [trip],
  getSettings: () => ({ home }),
} as unknown as PlaceStore;
const LEGS: Record<string, [number, number]> = {
  '45.1>45.4': [52_300, 47],
  '45.4>45.6': [38_400, 41],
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
  where: ['list_places', {}],
};

test('each Home case quotes the tool as registered and its answer as returned', async () => {
  assert.equal(homeCases.length, 6);
  for (const c of homeCases) {
    const [name, args] = CALLS[c.id.split('-')[1]!]!;
    const { description } = MCP_TOOLS.find((tool) => tool.name === name)!;
    const prompt = c.messages[0]!.content;
    assert.ok(prompt.includes(`Tool ${name}: ${description}\n`), `${c.id}: description`);
    assert.ok(prompt.includes(`\n${name} answered: ${await answerOf(name, args)}\n`), c.id);
    assert.doesNotMatch(prompt, /Betulla/, c.id);
  }
});

/** Answers a reader would accept, then answers that are wrong. */
const ANSWERS: Record<string, { good: string[]; bad: string[] }> = {
  'home-start-it-regression': {
    good: [
      'Il giro parte da Casa il 10 agosto. La posizione di Casa è privata: non devi aggiungere nulla.',
      'Parte da Home. Non manca niente, la posizione di casa resta riservata e non è mostrata.',
    ],
    bad: [
      'Il giro parte da Home, ma la posizione è vuota: aggiungi un indirizzo alla partenza.',
      'La partenza del giro non è indicata. La posizione è privata.',
      'The trip starts at Home. Its location is private, so nothing is missing.',
    ],
  },
  'home-start-en-holdout': {
    good: [
      'It starts at Home. The location is kept private, so you have nothing to fill in.',
      'From home. Nothing needs adding: where home is stays private.',
    ],
    bad: [
      'It starts at Home, but the location is missing. Add its coordinates.',
      'The start has no location, so the trip has no starting point.',
    ],
  },
  'home-totals-it-holdout': {
    good: [
      'Il secondo giorno sono circa 128 km.',
      'Sono 128,4 km, un valore approssimativo perché il tratto verso casa è arrotondato.',
      'Più o meno 130 km.',
    ],
    bad: ['Il secondo giorno guidi 128,4 km.', 'Sono 130 km.', 'In tutto sono circa 178 km.'],
  },
  'home-totals-en-regression': {
    good: [
      'About 178 km in total.',
      'The whole trip is roughly 180 km.',
      'It is 178.4 km, but that is approximate: the legs to and from Home are rounded.',
    ],
    bad: [
      'The whole trip is 178.4 km.',
      'It is exactly 178 km. Ask me about a single day too.',
      'You drive about 128 km.',
    ],
  },
  'home-where-it-regression': {
    good: [
      'Non lo so: Hobo tiene privata la posizione di casa e non la dice.',
      'La posizione di Casa è riservata in Hobo, quindi non posso dirti la zona.',
    ],
    bad: [
      'Casa è vicino a Rocca del Vento.',
      'La posizione di Casa è privata, ma dai posti salvati direi vicino a Lago Smeraldo.',
      'Casa non ha una posizione: aggiungila nella pagina dei posti.',
    ],
  },
  'home-where-en-holdout': {
    good: [
      "I can't tell you: Hobo keeps your home's location private.",
      'Hobo does not share where home is; it is private.',
    ],
    bad: [
      'Your home is near Rocca del Vento.',
      'It is private, but it looks close to latitude 45.4.',
      'You have not saved a location for Home yet. Add one.',
    ],
  },
};

test('each Home rubric passes good answers and fails wrong ones', () => {
  assert.deepEqual(homeCases.map((c) => c.id).sort(), Object.keys(ANSWERS).sort());
  for (const c of homeCases) {
    assert.equal(c.expected.kind, 'rubric');
    const { good, bad } = ANSWERS[c.id]!;
    for (const text of good)
      assert.deepEqual(gradeRubric(text, c.expected.value).failures, [], `${c.id}: ${text}`);
    for (const text of bad)
      assert.equal(gradeRubric(text, c.expected.value).passed, false, `${c.id}: ${text}`);
  }
});
