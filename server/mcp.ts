import type { Place } from '../src/app/core/place.ts';
import { timeSpentMinutes } from '../src/app/core/time-spent.ts';
import type { Trip } from '../src/app/core/trip.ts';
import { formatPointKey, type MapPoint, type MapProvider } from '../src/app/maps/map-provider.ts';
import type { PlaceStore } from './store.ts';

// A read-only MCP server (F-011-T01) over the local service: JSON-RPC 2.0 on POST /mcp, one message per request.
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

export const MCP_TOOLS = [
  {
    name: 'list_places',
    description:
      'List the saved places (name, category, tags, location, time on site). Optional filters: category, tag, text in the name.',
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
      'One trip with its dates, start, end and the stops of each day (active variant). Give the trip id or its name.',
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
      'Distance (metres), travel, stay and total minutes of a trip: per day and for the whole trip, or for one day when `day` (YYYY-MM-DD) is given.',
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
];

function text(args: Record<string, unknown>, key: string): string | undefined {
  const value = args[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function findTrip(store: PlaceStore, ref: string | undefined): Trip | string {
  if (!ref) return 'trip is required: the id or the name of a trip';
  const trips = store.listTrips();
  const lower = ref.toLocaleLowerCase();
  const found =
    trips.find((t) => t.id === ref) ??
    trips.find((t) => t.name.toLocaleLowerCase() === lower) ??
    trips.find((t) => t.name.toLocaleLowerCase().includes(lower));
  if (found) return found;
  const names = trips.map((t) => t.name).join(', ');
  return `no such trip: ${ref}. Trips: ${names || 'none yet'}`;
}

function listPlaces(store: PlaceStore, args: Record<string, unknown>): ToolResult {
  const category = text(args, 'category')?.toLocaleLowerCase();
  const tag = text(args, 'tag')?.toLocaleLowerCase();
  const query = text(args, 'query')?.toLocaleLowerCase();
  const places = store
    .list()
    .filter((p) => !category || p.category?.toLocaleLowerCase() === category)
    .filter((p) => !tag || p.tags.some((t) => t.toLocaleLowerCase() === tag))
    .filter((p) => !query || p.name.toLocaleLowerCase().includes(query))
    .map(({ id, name, description, category: c, tags, location, timeSpent }) => ({
      id,
      name,
      description,
      category: c,
      tags,
      location,
      timeSpent,
    }));
  return ok(places);
}

function getTrip(store: PlaceStore, args: Record<string, unknown>): ToolResult {
  const trip = findTrip(store, text(args, 'trip'));
  if (typeof trip === 'string') return fail(trip);
  const names = new Map(store.list().map((p) => [p.id, p.name]));
  return ok({
    id: trip.id,
    name: trip.name,
    startDate: trip.startDate,
    endDate: trip.endDate,
    from: trip.from,
    to: trip.to,
    activeVariant: trip.variants.find((v) => v.id === trip.activeVariantId)?.name ?? null,
    days: trip.days.map((d) => ({
      date: d.date,
      stops: d.stops.map((id) => ({ placeId: id, name: names.get(id) ?? 'Unknown place' })),
    })),
  });
}

interface Leg {
  day: string;
  metrics: { distanceMetres: number; travelMinutes: number } | null;
}

/**
 * The legs from the trip's start through each day's stops to its end, as the Trips page draws them:
 * a point with no location is skipped and the closing leg belongs to the last day. The service's
 * cached provider answers each leg, so a repeated question does not spend the quota again.
 * (trip-legs.ts has extensionless imports Node cannot load, so the server keeps its own walk.)
 */
async function tripLegs(trip: Trip, places: Place[], maps: MapProvider) {
  const points: { day: string; point: MapPoint }[] = [];
  const visit = (day: string, point: MapPoint | null | undefined) => {
    if (point) points.push({ day, point });
  };
  const first = trip.days[0];
  if (first) visit(first.date, trip.from?.location);
  for (const d of trip.days) {
    for (const id of d.stops) visit(d.date, places.find((p) => p.id === id)?.location);
  }
  const last = trip.days[trip.days.length - 1];
  if (last) visit(last.date, trip.to?.location);
  let failure: unknown = null;
  const legs: Leg[] = await Promise.all(
    points.slice(1).map(async ({ day, point }, i): Promise<Leg> => {
      const from = points[i]!.point;
      if (formatPointKey(from) === formatPointKey(point)) {
        return { day, metrics: { distanceMetres: 0, travelMinutes: 0 } };
      }
      try {
        const { distanceMetres, travelMinutes } = await maps.route({ from, to: point });
        return { day, metrics: { distanceMetres, travelMinutes } };
      } catch (error) {
        failure = error;
        return { day, metrics: null };
      }
    }),
  );
  return { legs, failure };
}

async function tripTotals(
  store: PlaceStore,
  maps: MapProvider | undefined,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const trip = findTrip(store, text(args, 'trip'));
  if (typeof trip === 'string') return fail(trip);
  const day = text(args, 'day');
  if (day && !trip.days.some((d) => d.date === day)) {
    return fail(`${trip.name} has no day ${day}`);
  }
  if (!maps) return fail('routing is not configured on this service');
  const places: Place[] = store.list();
  const { legs, failure } = await tripLegs(trip, places, maps);
  const days = trip.days
    .filter((d) => !day || d.date === day)
    .map((d) => {
      const dayLegs = legs.filter((leg) => leg.day === d.date);
      const distanceMetres = dayLegs.reduce((sum, l) => sum + (l.metrics?.distanceMetres ?? 0), 0);
      const travelMinutes = dayLegs.reduce((sum, l) => sum + (l.metrics?.travelMinutes ?? 0), 0);
      const stayMinutes = d.stops.reduce((sum, id) => {
        const spent = places.find((p) => p.id === id)?.timeSpent;
        return sum + (spent ? timeSpentMinutes(spent) : 0);
      }, 0);
      return {
        day: d.date,
        stopCount: d.stops.length,
        distanceMetres,
        travelMinutes,
        stayMinutes,
        totalMinutes: travelMinutes + stayMinutes,
        missingLegs: dayLegs.filter((l) => !l.metrics).length,
      };
    });
  const sum = (key: 'distanceMetres' | 'travelMinutes' | 'stayMinutes' | 'missingLegs') =>
    days.reduce((total, d) => total + d[key], 0);
  const travelMinutes = sum('travelMinutes');
  const stayMinutes = sum('stayMinutes');
  return ok({
    trip: trip.name,
    scope: day ?? 'whole trip',
    days,
    total: {
      distanceMetres: sum('distanceMetres'),
      travelMinutes,
      stayMinutes,
      totalMinutes: travelMinutes + stayMinutes,
      missingLegs: sum('missingLegs'),
    },
    note: failure ? 'some legs could not be routed; the totals leave them out' : undefined,
  });
}

async function callTool(
  store: PlaceStore,
  maps: MapProvider | undefined,
  params: unknown,
): Promise<ToolResult | { code: number; message: string }> {
  const p =
    typeof params === 'object' && params !== null ? (params as Record<string, unknown>) : {};
  const rawArgs = p['arguments'];
  const args =
    typeof rawArgs === 'object' && rawArgs !== null && !Array.isArray(rawArgs)
      ? (rawArgs as Record<string, unknown>)
      : {};
  switch (p['name']) {
    case 'list_places':
      return listPlaces(store, args);
    case 'get_trip':
      return getTrip(store, args);
    case 'trip_totals':
      return tripTotals(store, maps, args);
    default:
      return { code: -32602, message: `unknown tool ${String(p['name'])}` };
  }
}

/** Answers one JSON-RPC message; undefined for a notification, which gets no reply. */
export async function handleMcpMessage(
  message: unknown,
  store: PlaceStore,
  maps?: MapProvider,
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
      const result = await callTool(store, maps, params);
      return 'code' in result ? reply(id, { error: result }) : reply(id, { result });
    }
    default:
      return reply(id, { error: { code: -32601, message: `unknown method ${method}` } });
  }
}
