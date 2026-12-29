import { randomUUID } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import type { IncomingHttpHeaders } from 'node:http';
import { join } from 'node:path';
import {
  PLACE_LIMITS,
  type ImageAttribution,
  type Place,
  type PlaceFields,
} from '../src/app/core/place.ts';
import { sumTrip, tripLegEnds, type LegMetrics } from '../src/app/core/route-totals.ts';
import { timeSpentMinutes } from '../src/app/core/time-spent.ts';
import { TRIP_LIMITS, type Trip } from '../src/app/core/trip.ts';
import { formatPointKey, type MapPoint, type MapProvider } from '../src/app/maps/map-provider.ts';
import { homePrivacy } from './home-privacy.ts';
import { fetchPublicImage, type ImageFetchResult } from './image-fetch.ts';
import { MAX_IMAGE_BYTES, sanitizeImage } from './images.ts';
import { MapProviderError } from './map-adapter.ts';
import { isStatelessMcp, MCP_REVISION, refuseStatelessMcp } from './mcp-revision.ts';
import type { PlaceStore } from './store.ts';

// An MCP server (F-011-T01) over the local service: JSON-RPC 2.0 on POST /mcp, one message per request.
// Read tools, and the write tools of the F-018-T01 contract (docs/DESIGN.md, "Write tools").
// The revisions agreed in the `initialize` handshake; the one without it is in mcp-revision.ts.
const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const SERVER_INFO = { name: 'hobo', version: '0.1.0' };

interface RpcRequest {
  jsonrpc?: unknown;
  id?: unknown;
  method?: unknown;
  params?: unknown;
}

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean };

const ok = (value: unknown): ToolResult => ({
  content: [{ type: 'text', text: JSON.stringify(value) }],
});
const fail = (message: string): ToolResult => ({
  content: [{ type: 'text', text: message }],
  isError: true,
});

/** Legs routed at once by one trip_totals call, so one call cannot flood the provider (F-011-T04). */
const ROUTE_CONCURRENCY = 4;

/** A tool argument of the wrong type or shape: the call answers with its message. */
class ArgumentError extends Error {}

export const MCP_TOOLS = [
  {
    name: 'list_places',
    description:
      "List the saved places (name, category, tags, location, time on site, imageCount and firstImageUrl: the path of the first image on this service, null when the place has none). Optional filters: category, tag, text in the name. The owner's home is only called Home (isHome), with no location or details: they are private, not missing.",
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string' },
        tag: { type: 'string' },
        query: { type: 'string', description: 'Text to find in the place name' },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'get_trip',
    description:
      "One trip with its dates, start, end and the stops of each day (active variant). Give the trip id or its name. The owner's home is only called Home (isHome), with no location: it is private, not missing.",
    inputSchema: {
      type: 'object',
      properties: { trip: { type: 'string', description: 'Trip id or name' } },
      required: ['trip'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'trip_totals',
    description:
      'Distance (metres), travel, stay and total minutes of a trip: per day and for the whole trip, or for one day when `day` (YYYY-MM-DD) is given. Each leg to or from Home is rounded to 10 km and 15 minutes, and at least that; homeLegsRounded counts them: when it is above 0, say the numbers are approximate.',
    inputSchema: {
      type: 'object',
      properties: {
        trip: { type: 'string', description: 'Trip id or name' },
        day: { type: 'string', description: 'One day of the trip, YYYY-MM-DD' },
      },
      required: ['trip'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'hobo_find_place',
    description:
      'Find a place by name with the geocoding provider: candidates with name, address, lat, lon and providerId. Several candidates mean the name is ambiguous: ask which one. None is an empty list.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'The place name, 1 to 200 characters' },
        limit: { type: 'integer', description: '1 to 10, default 5' },
      },
      required: ['query'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'hobo_add_place_to_trip',
    description:
      'CHANGES DATA: appends a place to one day of a trip (the active plan). Give exactly one of candidate (as hobo_find_place returned it: it becomes a new saved place) or placeId (a saved place). day defaults to the last day of the trip. A repeated requestId returns the first answer and writes nothing.',
    inputSchema: {
      type: 'object',
      properties: {
        tripId: { type: 'string', description: 'Trip id or name' },
        candidate: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            lat: { type: 'number' },
            lon: { type: 'number' },
            address: { type: 'string' },
            providerId: { type: ['string', 'null'] },
          },
          required: ['name', 'lat', 'lon'],
          additionalProperties: false,
        },
        placeId: { type: 'string', description: 'The id of a saved place' },
        day: { type: 'string', description: 'A day of the trip, YYYY-MM-DD' },
        requestId: { type: 'string', description: '1 to 100 characters, one per intended change' },
      },
      required: ['tripId', 'requestId'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
  },
  {
    name: 'hobo_set_place_image',
    description:
      'CHANGES DATA: adds an image to a saved place, with its attribution. Give the image as base64 bytes or as an https URL the service fetches (JPEG, PNG or WebP, at most 5 MB). A repeated requestId returns the first answer and writes nothing.',
    inputSchema: {
      type: 'object',
      properties: {
        placeId: { type: 'string', description: 'The id of a saved place' },
        image: {
          type: 'object',
          description: 'Exactly one of base64 (the bytes) or url (https:)',
          properties: { base64: { type: 'string' }, url: { type: 'string' } },
          additionalProperties: false,
        },
        attribution: {
          type: 'object',
          properties: {
            source: { type: 'string', description: '1 to 100 characters' },
            licence: { type: 'string', description: '1 to 100 characters' },
            author: { type: 'string', description: 'At most 200 characters' },
            url: { type: 'string', description: 'An https: link, or empty for your own image' },
          },
          required: ['source', 'licence', 'author', 'url'],
          additionalProperties: false,
        },
        requestId: { type: 'string', description: '1 to 100 characters, one per intended change' },
      },
      required: ['placeId', 'image', 'attribution', 'requestId'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
  },
];

const WRITE_TOOLS = new Set(
  MCP_TOOLS.filter((tool) => tool.annotations.readOnlyHint === false).map((tool) => tool.name),
);

/** True when `message` calls a tool that saves data or uploads an image. */
export function isMcpWriteCall(message: unknown): boolean {
  if (typeof message !== 'object' || message === null || Array.isArray(message)) return false;
  const { method, params } = message as RpcRequest;
  if (method !== 'tools/call' || typeof params !== 'object' || params === null) return false;
  const name = (params as Record<string, unknown>)['name'];
  return typeof name === 'string' && WRITE_TOOLS.has(name);
}

/** What the write tools need besides the store; `fetchImage` is replaced in tests. */
export interface McpWriteOptions {
  imagesDir?: string;
  fetchImage?: (url: string) => Promise<ImageFetchResult>;
}

function text(args: Record<string, unknown>, key: string): string | undefined {
  const value = args[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw new ArgumentError(`${key} must be a string`);
  return value.trim() || undefined;
}

function findTrip(store: PlaceStore, ref: string | undefined): Trip | string {
  if (!ref) return 'trip is required: the id or the name of a trip';
  const trips = store.listTrips();
  const lower = ref.toLocaleLowerCase();
  const byId = trips.find((t) => t.id === ref);
  if (byId) return byId;
  const same = trips.filter((t) => t.name.toLocaleLowerCase() === lower);
  if (same.length === 1) return same[0]!;
  if (same.length > 1) {
    const each = same.map((t) => `${t.name} (${t.startDate} to ${t.endDate}, id ${t.id})`);
    return `${ref} is the name of several trips: ${each.join('; ')}. Give the id`;
  }
  const partial = trips.filter((t) => t.name.toLocaleLowerCase().includes(lower));
  if (partial.length === 1) return partial[0]!;
  if (partial.length > 1) {
    return `${ref} matches several trips: ${partial.map((t) => t.name).join(', ')}. Give the full name or the id`;
  }
  const names = trips.map((t) => t.name).join(', ');
  return `no such trip: ${ref}. Trips: ${names || 'none yet'}`;
}

function listPlaces(store: PlaceStore, args: Record<string, unknown>): ToolResult {
  const category = text(args, 'category')?.toLocaleLowerCase();
  const tag = text(args, 'tag')?.toLocaleLowerCase();
  const query = text(args, 'query')?.toLocaleLowerCase();
  const home = homePrivacy(store.getSettings().home, store.list());
  // Hidden first, then filtered: a guess of home's name, category or tag finds nothing.
  const places = store
    .list()
    .map(home.place)
    .filter((p) => !category || p.category?.toLocaleLowerCase() === category)
    .filter((p) => !tag || p.tags.some((t) => t.toLocaleLowerCase() === tag))
    .filter((p) => !query || p.name.toLocaleLowerCase().includes(query))
    .map(({ id, name, description, category: c, tags, location, timeSpent, images, isHome }) => ({
      id,
      name,
      description,
      category: c,
      tags,
      location,
      timeSpent,
      imageCount: images.length,
      firstImageUrl: images[0]
        ? `/api/places/${encodeURIComponent(id)}/images/${encodeURIComponent(images[0])}`
        : null,
      ...(isHome && { isHome }),
    }));
  return ok(places);
}

function getTrip(store: PlaceStore, args: Record<string, unknown>): ToolResult {
  const trip = findTrip(store, text(args, 'trip'));
  if (typeof trip === 'string') return fail(trip);
  const home = homePrivacy(store.getSettings().home, store.list());
  const names = new Map(store.list().map((p) => [p.id, home.placeName(p)]));
  return ok({
    id: trip.id,
    name: trip.name,
    startDate: trip.startDate,
    endDate: trip.endDate,
    from: home.end(trip.from),
    to: home.end(trip.to),
    activeVariant: trip.variants.find((v) => v.id === trip.activeVariantId)?.name ?? null,
    days: trip.days.map((d) => ({
      date: d.date,
      stops: d.stops.map((id) => ({ placeId: id, name: names.get(id) ?? 'Unknown place' })),
    })),
  });
}

interface Leg {
  day: string;
  metrics: LegMetrics | null;
  /** To or from home: its metrics are rounded. */
  atHome: boolean;
}

/** Runs `work` on every item, at most `limit` at a time. */
async function eachLimited<T>(
  items: readonly T[],
  limit: number,
  work: (item: T) => Promise<void>,
) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await work(items[next++]!);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

/**
 * The trip's legs (`tripLegEnds`, as the Trips page draws them), routed. With `day`, only that day's
 * legs are routed. A point pair is asked for once, at most ROUTE_CONCURRENCY at a time, and
 * the service's cached provider answers each, so a repeated question does not spend the quota again.
 * A leg to or from home is rounded before it is added up, so no sum gives it away (F-003-T05).
 */
async function tripLegs(
  trip: Trip,
  places: Place[],
  maps: MapProvider,
  day: string | undefined,
  home: ReturnType<typeof homePrivacy>,
) {
  const pairs = tripLegEnds(trip.from, trip.to, trip.days, places)
    .map((leg) => ({
      day: leg.day,
      from: leg.from.location,
      to: leg.to.location,
      // Two homes at different points too: an exact leg between them would measure where home is.
      atHome:
        (home.isHome(leg.from) || home.isHome(leg.to)) &&
        formatPointKey(leg.from.location) !== formatPointKey(leg.to.location),
    }))
    .filter((pair) => !day || pair.day === day);
  const key = (pair: { from: MapPoint; to: MapPoint }) =>
    `${formatPointKey(pair.from)};${formatPointKey(pair.to)}`;
  const routed = new Map<string, Leg['metrics']>();
  const unique = new Map(pairs.map((pair) => [key(pair), pair]));
  let failure: unknown = null;
  await eachLimited([...unique], ROUTE_CONCURRENCY, async ([k, { from, to }]) => {
    if (formatPointKey(from) === formatPointKey(to)) {
      routed.set(k, { distanceMetres: 0, travelMinutes: 0 });
      return;
    }
    try {
      const { distanceMetres, travelMinutes } = await maps.route({ from, to });
      routed.set(k, { distanceMetres, travelMinutes });
    } catch (error) {
      failure ??= error;
      routed.set(k, null);
    }
  });
  const legs: Leg[] = pairs.map((pair) => {
    const metrics = routed.get(key(pair))!;
    const { day: date, atHome } = pair;
    return { day: date, metrics: metrics && atHome ? home.leg(metrics) : metrics, atHome };
  });
  return { legs, failure };
}

/** What the provider said when a call failed: its code and message, for the tool answer. */
function providerError(
  failure: unknown,
  fallback = 'The routing provider could not route a leg.',
): { code: string; message: string } | undefined {
  if (failure === null) return undefined;
  return failure instanceof MapProviderError
    ? { code: failure.code, message: failure.userMessage }
    : { code: 'upstream_error', message: fallback };
}

async function tripTotals(
  store: PlaceStore,
  maps: MapProvider | undefined,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const trip = findTrip(store, text(args, 'trip'));
  if (typeof trip === 'string') return fail(trip);
  const day = text(args, 'day');
  if (day && !/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return fail('day must be a date as YYYY-MM-DD');
  }
  if (day && !trip.days.some((d) => d.date === day)) {
    return fail(`${trip.name} has no day ${day}`);
  }
  if (!maps) return fail('routing is not configured on this service');
  const places: Place[] = store.list();
  const { legs, failure } = await tripLegs(
    trip,
    places,
    maps,
    day,
    homePrivacy(store.getSettings().home, places),
  );
  const days = trip.days.filter((d) => !day || d.date === day);
  const totals = (shown: string[]) => ({
    ...sumTrip(legs, days, places, shown, timeSpentMinutes),
    homeLegsRounded: legs.filter(
      (l) => l.metrics && l.atHome && (!shown.length || shown.includes(l.day)),
    ).length,
  });
  return ok({
    trip: trip.name,
    scope: day ?? 'whole trip',
    days: days.map((d) => ({ day: d.date, stopCount: d.stops.length, ...totals([d.date]) })),
    total: totals([]),
    providerError: providerError(failure),
  });
}

function record(args: Record<string, unknown>, key: string): Record<string, unknown> {
  const value = args[key];
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new ArgumentError(`${key}: give an object`);
  return value as Record<string, unknown>;
}

/** A string field of 0 or `min` to `max` characters, named with its path in the refusal. */
function field(
  args: Record<string, unknown>,
  key: string,
  path: string,
  min: number,
  max: number,
): string {
  const value = args[key];
  if (typeof value !== 'string') throw new ArgumentError(`${path}: give a string`);
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max)
    throw new ArgumentError(`${path}: ${min} to ${max} characters`);
  return trimmed;
}

function attributionOf(args: Record<string, unknown>): ImageAttribution {
  const given = record(args, 'attribution');
  const unknown = Object.keys(given).find(
    (k) => !['source', 'licence', 'author', 'url'].includes(k),
  );
  if (unknown) throw new ArgumentError(`attribution.${unknown}: not a field of attribution`);
  const url = field(given, 'url', 'attribution.url', 0, 2000);
  if (url) {
    let parsed: URL | undefined;
    try {
      parsed = new URL(url);
    } catch {
      parsed = undefined;
    }
    if (parsed?.protocol !== 'https:')
      throw new ArgumentError('attribution.url: an https: link, or empty for your own image');
  }
  return {
    source: field(given, 'source', 'attribution.source', 1, 100),
    licence: field(given, 'licence', 'attribution.licence', 1, 100),
    author: field(given, 'author', 'attribution.author', 0, 200),
    url,
  };
}

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

async function setPlaceImage(
  store: PlaceStore,
  options: McpWriteOptions,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const tool = 'hobo_set_place_image';
  const requestId = field(args, 'requestId', 'requestId', 1, 100);
  const first = store.requestAnswer(tool, requestId);
  if (first !== undefined) return ok(first);
  const placeId = field(args, 'placeId', 'placeId', 1, 200);
  const place = store.get(placeId);
  if (!place) return fail('placeId: no saved place has this id');
  if (place.images.length >= PLACE_LIMITS.images)
    return fail(`placeId: the place already has ${PLACE_LIMITS.images} images`);
  const image = record(args, 'image');
  const attribution = attributionOf(args);
  const unknown = Object.keys(image).find((k) => k !== 'base64' && k !== 'url');
  if (unknown) return fail(`image.${unknown}: give base64 or url`);
  if ('base64' in image && 'url' in image) return fail('image: give base64 or url, not both');
  if (!options.imagesDir) return fail('image: images are not stored on this service');

  let bytes: Buffer;
  if ('base64' in image) {
    if (typeof image['base64'] !== 'string') return fail('image.base64: give a string');
    const encoded = image['base64'].replace(/\s/g, '');
    if (!BASE64.test(encoded) || encoded.length % 4 !== 0)
      return fail('image.base64: not valid base64');
    if ((encoded.length / 4) * 3 > MAX_IMAGE_BYTES + 2)
      return fail(`image: larger than ${MAX_IMAGE_BYTES} bytes`);
    bytes = Buffer.from(encoded, 'base64');
  } else if ('url' in image) {
    if (typeof image['url'] !== 'string') return fail('image.url: give a string');
    const fetched = await (options.fetchImage ?? fetchPublicImage)(image['url'].trim());
    if (!fetched.ok) return fail(fetched.error);
    bytes = fetched.bytes;
  } else return fail('image: give base64 or url');

  const sanitized = sanitizeImage(bytes);
  if (!sanitized.ok) {
    if (sanitized.status === 415) return fail('image: not a JPEG, PNG or WebP image');
    if (sanitized.status === 413) return fail(`image: larger than ${MAX_IMAGE_BYTES} bytes`);
    return fail(`image: ${sanitized.error}`);
  }
  // A URL fetch awaited: the same requestId may have finished meanwhile, or the place filled up.
  const again = store.requestAnswer(tool, requestId);
  if (again !== undefined) return ok(again);
  const current = store.get(placeId);
  if (!current) return fail('placeId: no saved place has this id');
  if (current.images.length >= PLACE_LIMITS.images)
    return fail(`placeId: the place already has ${PLACE_LIMITS.images} images`);
  const stored = `${randomUUID()}.${sanitized.ext}`;
  mkdirSync(options.imagesDir, { recursive: true });
  const file = join(options.imagesDir, stored);
  writeFileSync(file, sanitized.data);
  const answer = { placeId, image: stored, attribution };
  try {
    store.addAttributedImage(placeId, stored, attribution, { tool, requestId, answer });
  } catch (error) {
    rmSync(file, { force: true });
    throw error;
  }
  return ok(answer);
}

const MAX_FIND_LIMIT = 10;

/** Refuses an argument the tool's schema does not name (additionalProperties: false). */
function onlyKnown(args: Record<string, unknown>, tool: (typeof MCP_TOOLS)[number]) {
  const unknown = Object.keys(args).find((k) => !Object.hasOwn(tool.inputSchema.properties, k));
  if (unknown) throw new ArgumentError(`${unknown}: not an argument of ${tool.name}`);
}

async function findPlace(
  maps: MapProvider | undefined,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const query = field(args, 'query', 'query', 1, 200);
  const limit = args['limit'] ?? 5;
  if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > MAX_FIND_LIMIT)
    return fail(`limit: a whole number from 1 to ${MAX_FIND_LIMIT}`);
  if (!maps) return fail('query: geocoding is not configured on this service');
  try {
    const found = await maps.geocode({ query, limit });
    const candidates = found.slice(0, limit).map((c) => ({
      name: c.label.split(',')[0]!.trim() || c.label,
      address: c.label,
      lat: c.location.lat,
      lon: c.location.lng,
      // GeocodeCandidate carries no provider id yet; the field stays in the answer for the contract.
      providerId: null,
    }));
    return ok({ candidates });
  } catch (error) {
    return ok({
      candidates: [],
      providerError: providerError(error, 'The place search failed.'),
    });
  }
}

function coordinate(args: Record<string, unknown>, key: 'lat' | 'lon', limit: number): number {
  const value = args[key];
  if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > limit)
    throw new ArgumentError(`candidate.${key}: a number from -${limit} to ${limit}`);
  return value;
}

/** A hobo_find_place candidate as the fields of a new place: its name and location. */
function candidateFields(args: Record<string, unknown>): PlaceFields {
  const given = record(args, 'candidate');
  const unknown = Object.keys(given).find(
    (k) => !['name', 'lat', 'lon', 'address', 'providerId'].includes(k),
  );
  if (unknown) throw new ArgumentError(`candidate.${unknown}: not a field of candidate`);
  if (given['address'] !== undefined) field(given, 'address', 'candidate.address', 0, 500);
  if (given['providerId'] !== undefined && given['providerId'] !== null)
    field(given, 'providerId', 'candidate.providerId', 0, 200);
  return {
    name: field(given, 'name', 'candidate.name', 1, PLACE_LIMITS.name),
    description: '',
    images: [],
    category: null,
    tags: [],
    notes: '',
    privateNotes: '',
    location: { lat: coordinate(given, 'lat', 90), lng: coordinate(given, 'lon', 180) },
    timeSpent: null,
  };
}

function addPlaceToTrip(store: PlaceStore, args: Record<string, unknown>): ToolResult {
  const tool = 'hobo_add_place_to_trip';
  const requestId = field(args, 'requestId', 'requestId', 1, 100);
  const first = store.requestAnswer(tool, requestId);
  if (first !== undefined) return ok(first);
  const tripRef = typeof args['tripId'] === 'string' ? args['tripId'].trim() : undefined;
  if (args['tripId'] !== undefined && typeof args['tripId'] !== 'string')
    return fail('tripId: give a string');
  const trip = findTrip(store, tripRef);
  if (typeof trip === 'string') return fail(`tripId: ${trip}`);
  const hasCandidate = args['candidate'] !== undefined;
  const hasPlaceId = args['placeId'] !== undefined;
  if (hasCandidate && hasPlaceId) return fail('candidate: give candidate or placeId, not both');
  if (!hasCandidate && !hasPlaceId) return fail('placeId: give candidate or placeId');
  let place: { placeId: string } | { fields: PlaceFields };
  if (hasPlaceId) {
    const placeId = field(args, 'placeId', 'placeId', 1, 200);
    if (!store.get(placeId)) return fail('placeId: no saved place has this id');
    place = { placeId };
  } else place = { fields: candidateFields(args) };
  const day = args['day'] === undefined ? trip.days.at(-1)?.date : field(args, 'day', 'day', 1, 10);
  const span = `${trip.name} (${trip.startDate} to ${trip.endDate})`;
  if (!day) return fail(`day: ${span} has no days`);
  const target = trip.days.find((d) => d.date === day);
  if (!target) return fail(`day: ${day} is not a day of ${span}`);
  if (target.stops.length >= TRIP_LIMITS.stopsPerDay)
    return fail(`day: ${day} already has ${TRIP_LIMITS.stopsPerDay} stops`);
  const answer = store.addStopToTrip(trip.id, day, place, { tool, requestId });
  if (!answer) return fail('tripId: the trip or the place is gone');
  return ok(answer);
}

async function callTool(
  store: PlaceStore,
  maps: MapProvider | undefined,
  options: McpWriteOptions,
  params: unknown,
): Promise<ToolResult | { code: number; message: string }> {
  const p =
    typeof params === 'object' && params !== null ? (params as Record<string, unknown>) : {};
  const rawArgs = p['arguments'];
  const args =
    typeof rawArgs === 'object' && rawArgs !== null && !Array.isArray(rawArgs)
      ? (rawArgs as Record<string, unknown>)
      : {};
  try {
    const known = MCP_TOOLS.find((t) => t.name === p['name']);
    if (known) onlyKnown(args, known);
    switch (p['name']) {
      case 'list_places':
        return listPlaces(store, args);
      case 'get_trip':
        return getTrip(store, args);
      case 'trip_totals':
        return await tripTotals(store, maps, args);
      case 'hobo_find_place':
        return await findPlace(maps, args);
      case 'hobo_add_place_to_trip':
        return addPlaceToTrip(store, args);
      case 'hobo_set_place_image':
        return await setPlaceImage(store, options, args);
      default:
        return { code: -32602, message: `unknown tool ${String(p['name'])}` };
    }
  } catch (error) {
    if (error instanceof ArgumentError) return fail(error.message);
    throw error;
  }
}

/** Answers one POST /mcp in the revision it speaks: with the handshake (2025-06-18 and older) or without (2026-07-28). */
export async function answerMcpRequest(
  message: unknown,
  headers: IncomingHttpHeaders,
  store: PlaceStore,
  maps?: MapProvider,
  options: McpWriteOptions = {},
): Promise<{ status: number; reply?: unknown }> {
  const { id, method } = (message ?? {}) as RpcRequest;
  if (id === undefined || !isStatelessMcp(message, headers)) {
    const reply = await handleMcpMessage(message, store, maps, options);
    return { status: reply === undefined ? 202 : 200, reply };
  }
  const envelope = { jsonrpc: '2.0', id };
  const refusal = refuseStatelessMcp(message, headers);
  if (refusal) return { status: 400, reply: { ...envelope, error: refusal } };

  const about = {
    resultType: 'complete',
    _meta: { 'io.modelcontextprotocol/serverInfo': SERVER_INFO },
  };
  const uncached = { ttlMs: 0, cacheScope: 'private' };
  switch (method) {
    case 'server/discover': {
      const result = { supportedVersions: [MCP_REVISION], capabilities: { tools: {} } };
      return { status: 200, reply: { ...envelope, result: { ...result, ...uncached, ...about } } };
    }
    case 'tools/list': {
      const result = { tools: MCP_TOOLS, ...uncached, ...about };
      return { status: 200, reply: { ...envelope, result } };
    }
    case 'tools/call': {
      const result = await callTool(store, maps, options, (message as RpcRequest).params);
      const body = 'code' in result ? { error: result } : { result: { ...result, ...about } };
      return { status: 200, reply: { ...envelope, ...body } };
    }
    default: {
      const error = { code: -32601, message: `unknown method ${String(method)}` };
      return { status: 404, reply: { ...envelope, error } };
    }
  }
}

/** Answers one JSON-RPC message of 2025-06-18 or older; undefined for a notification, which gets no reply. */
export async function handleMcpMessage(
  message: unknown,
  store: PlaceStore,
  maps?: MapProvider,
  options: McpWriteOptions = {},
): Promise<unknown> {
  const reply = (id: unknown, body: object) => ({ jsonrpc: '2.0', id, ...body });
  if (typeof message !== 'object' || message === null || Array.isArray(message)) {
    return reply(null, { error: { code: -32600, message: 'send one JSON-RPC request object' } });
  }
  const { id, method, params } = message as RpcRequest;
  if (id === undefined) return undefined;
  if (typeof method !== 'string') {
    return reply(id, { error: { code: -32600, message: 'method is required' } });
  }
  switch (method) {
    case 'initialize': {
      const asked = (params as { protocolVersion?: unknown } | undefined)?.protocolVersion;
      const protocolVersion =
        typeof asked === 'string' && PROTOCOL_VERSIONS.includes(asked)
          ? asked
          : PROTOCOL_VERSIONS[0];
      return reply(id, {
        result: { protocolVersion, capabilities: { tools: {} }, serverInfo: SERVER_INFO },
      });
    }
    case 'ping':
      return reply(id, { result: {} });
    case 'tools/list':
      return reply(id, { result: { tools: MCP_TOOLS } });
    case 'tools/call': {
      const result = await callTool(store, maps, options, params);
      return 'code' in result ? reply(id, { error: result }) : reply(id, { result });
    }
    default:
      return reply(id, { error: { code: -32601, message: `unknown method ${method}` } });
  }
}
