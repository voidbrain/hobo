// Framework-free: the legs of a trip, fetched through the map adapter (F-004-T02).
import type { LegMetrics } from '../core/route-totals';
import type { Place } from '../core/place';
import { timeSpentMinutes } from '../core/time-spent';
import type { TripDay, TripEndpoint } from '../core/trip';
import {
  formatPointKey,
  type MapPoint,
  type MatrixRequest,
  type MatrixResult,
  type RouteRequest,
  type RouteResult,
} from './map-provider';

/** One leg between two located points of a trip, on the day it is driven. */
export interface TripLegSpec {
  readonly day: string;
  readonly fromName: string;
  readonly toName: string;
  readonly from: MapPoint;
  readonly to: MapPoint;
}

/** A leg with its metrics; `metrics` is null when the adapter could not give them. */
export interface TripLeg extends TripLegSpec {
  readonly metrics: LegMetrics | null;
  /** The route line the map draws (F-004-T03); empty until fetched. */
  readonly geometry: readonly MapPoint[];
}

interface FetchedLeg {
  readonly metrics: LegMetrics;
  readonly geometry: readonly MapPoint[];
}

/** Legs already fetched, by point pair: a leg is asked for once however often the trip changes. */
export type LegMemo = Map<string, FetchedLeg>;

/** A leg as the memo knows it: metrics and line once fetched, null and empty before. */
export function memoLeg(spec: TripLegSpec, memo: LegMemo): TripLeg {
  const fetched = memo.get(legMemoKey(spec));
  return { ...spec, metrics: fetched?.metrics ?? null, geometry: fetched?.geometry ?? [] };
}

export type RouteFetcher = (request: RouteRequest) => Promise<RouteResult>;

/** The `LegMemo` key of a leg: its two points, to six decimals. */
export const legMemoKey = (spec: TripLegSpec): string =>
  JSON.stringify([formatPointKey(spec.from), formatPointKey(spec.to)]);

/**
 * The ordered legs: from, each day's stops, then to. A point with no location (a custom name,
 * an unmapped place) is skipped, so the legs join the located points on either side of it.
 * The closing leg belongs to the last day.
 */
export function tripLegSpecs(
  from: TripEndpoint | null,
  to: TripEndpoint | null,
  days: readonly TripDay[],
  places: readonly Place[],
): TripLegSpec[] {
  if (days.length === 0) return [];
  const specs: TripLegSpec[] = [];
  let cursor: { name: string; point: MapPoint } | null = from?.location
    ? { name: from.name, point: from.location }
    : null;
  const visit = (day: string, name: string, point: MapPoint | null | undefined) => {
    if (!point) return;
    if (cursor) {
      specs.push({ day, fromName: cursor.name, toName: name, from: cursor.point, to: point });
    }
    cursor = { name, point };
  };
  for (const day of days) {
    for (const placeId of day.stops) {
      const place = places.find((candidate) => candidate.id === placeId);
      visit(day.date, place?.name ?? 'Unknown place', place?.location);
    }
  }
  visit(days[days.length - 1]!.date, to?.name ?? '', to?.location);
  return specs;
}

/**
 * Metrics for each leg. A leg in `memo` is not asked for again, so a changed stop fetches only
 * the legs that touch it; a leg between identical points is zero without a call. A leg the
 * adapter fails on is left out of `memo` and comes back with null metrics.
 */
export async function fetchTripLegs(
  specs: readonly TripLegSpec[],
  route: RouteFetcher,
  memo: LegMemo,
): Promise<{ legs: TripLeg[]; failure: unknown }> {
  const missing = new Map<string, TripLegSpec>();
  for (const spec of specs) {
    const key = legMemoKey(spec);
    if (memo.has(key) || missing.has(key)) continue;
    if (formatPointKey(spec.from) === formatPointKey(spec.to)) {
      memo.set(key, { metrics: { distanceMetres: 0, travelMinutes: 0 }, geometry: [] });
    } else {
      missing.set(key, spec);
    }
  }
  let failure: unknown = null;
  await Promise.all(
    [...missing].map(async ([key, spec]) => {
      try {
        const { distanceMetres, travelMinutes, geometry } = await route({
          from: spec.from,
          to: spec.to,
        });
        memo.set(key, { metrics: { distanceMetres, travelMinutes }, geometry });
      } catch (error) {
        failure = error;
      }
    }),
  );
  return {
    legs: specs.map((spec) => memoLeg(spec, memo)),
    failure,
  };
}

export type MatrixFetcher = (request: MatrixRequest) => Promise<MatrixResult>;

/**
 * Metrics of the legs neither `known` nor `memo` has, from one matrix request over their distinct
 * points (F-005-T02), stored in `memo` without route lines. A leg between identical points is zero.
 */
export async function fetchMatrixLegs(
  specs: readonly TripLegSpec[],
  matrix: MatrixFetcher,
  known: LegMemo,
  memo: LegMemo,
): Promise<void> {
  const points: MapPoint[] = [];
  const indexes = new Map<string, number>();
  const indexOf = (point: MapPoint) => {
    const key = formatPointKey(point);
    if (!indexes.has(key)) {
      indexes.set(key, points.length);
      points.push(point);
    }
    return indexes.get(key)!;
  };
  const wanted = new Map<string, { from: number; to: number }>();
  for (const spec of specs) {
    const key = legMemoKey(spec);
    if (known.has(key) || memo.has(key) || wanted.has(key)) continue;
    if (formatPointKey(spec.from) === formatPointKey(spec.to)) {
      memo.set(key, { metrics: { distanceMetres: 0, travelMinutes: 0 }, geometry: [] });
    } else {
      wanted.set(key, { from: indexOf(spec.from), to: indexOf(spec.to) });
    }
  }
  if (wanted.size === 0) return;
  const { cells } = await matrix({ points });
  for (const [key, pair] of wanted) {
    const cell = cells.find((c) => c.fromIndex === pair.from && c.toIndex === pair.to);
    if (cell) {
      const { distanceMetres, travelMinutes } = cell;
      memo.set(key, { metrics: { distanceMetres, travelMinutes }, geometry: [] });
    }
  }
}

export interface DaysSummary {
  readonly distanceMetres: number;
  readonly travelMinutes: number;
  /** Time on site of the stops on the days; a place with no time on site adds none. */
  readonly stayMinutes: number;
  readonly totalMinutes: number;
  /** Legs on the days with no metrics: still loading, or the adapter could not give them. */
  readonly missingLegs: number;
  readonly legs: readonly TripLeg[];
}

/** Totals for the days in `shown`, or for the whole trip when `shown` is empty (F-004-T03). */
export function summarizeTripLegs(
  legs: readonly TripLeg[],
  days: readonly TripDay[],
  places: readonly Place[],
  shown: readonly string[],
): DaysSummary {
  const isShown = (date: string) => shown.length === 0 || shown.includes(date);
  const shownLegs = legs.filter((leg) => isShown(leg.day));
  let distanceMetres = 0;
  let travelMinutes = 0;
  for (const leg of shownLegs) {
    distanceMetres += leg.metrics?.distanceMetres ?? 0;
    travelMinutes += leg.metrics?.travelMinutes ?? 0;
  }
  let stayMinutes = 0;
  for (const day of days.filter((candidate) => isShown(candidate.date))) {
    for (const placeId of day.stops) {
      const spent = places.find((place) => place.id === placeId)?.timeSpent;
      if (spent) stayMinutes += timeSpentMinutes(spent);
    }
  }
  return {
    distanceMetres,
    travelMinutes,
    stayMinutes,
    totalMinutes: travelMinutes + stayMinutes,
    missingLegs: shownLegs.filter((leg) => !leg.metrics).length,
    legs: shownLegs,
  };
}
