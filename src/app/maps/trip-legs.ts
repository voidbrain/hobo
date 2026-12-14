// Framework-free: the legs of a trip, fetched through the map adapter (F-004-T02).
import type { LegMetrics } from '../core/route-totals';
import type { Place } from '../core/place';
import type { TripDay, TripEndpoint } from '../core/trip';
import { formatPointKey, type MapPoint, type RouteRequest, type RouteResult } from './map-provider';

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
}

/** Legs already fetched, by point pair: a leg is asked for once however often the trip changes. */
export type LegMemo = Map<string, LegMetrics>;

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
      memo.set(key, { distanceMetres: 0, travelMinutes: 0 });
    } else {
      missing.set(key, spec);
    }
  }
  let failure: unknown = null;
  await Promise.all(
    [...missing].map(async ([key, spec]) => {
      try {
        const { distanceMetres, travelMinutes } = await route({ from: spec.from, to: spec.to });
        memo.set(key, { distanceMetres, travelMinutes });
      } catch (error) {
        failure = error;
      }
    }),
  );
  return {
    legs: specs.map((spec) => ({ ...spec, metrics: memo.get(legMemoKey(spec)) ?? null })),
    failure,
  };
}
