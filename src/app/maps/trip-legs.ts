// Framework-free: the legs of a trip, fetched through the map adapter (F-004-T02).
import { sumTrip, tripLegEnds, type LegMetrics, type TripSums } from '../core/route-totals';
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

/** The legs of a trip with the names the page shows; which points make a leg is `tripLegEnds`. */
export function tripLegSpecs(
  from: TripEndpoint | null,
  to: TripEndpoint | null,
  days: readonly TripDay[],
  places: readonly Place[],
): TripLegSpec[] {
  return tripLegEnds(from, to, days, places).map((leg) => ({
    day: leg.day,
    fromName: leg.from.name,
    toName: leg.to.name,
    from: leg.from.location,
    to: leg.to.location,
  }));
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

export interface DaysSummary extends TripSums {
  readonly legs: readonly TripLeg[];
}

/** Totals for the days in `shown`, or for the whole trip when `shown` is empty (F-004-T03), with their legs. */
export function summarizeTripLegs(
  legs: readonly TripLeg[],
  days: readonly TripDay[],
  places: readonly Place[],
  shown: readonly string[],
): DaysSummary {
  return {
    ...sumTrip(legs, days, places, shown, timeSpentMinutes),
    legs: legs.filter((leg) => shown.length === 0 || shown.includes(leg.day)),
  };
}
