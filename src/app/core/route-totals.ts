// The one definition of a trip's legs and totals: the Trips page (src/app/maps/trip-legs.ts) and NERV's trip_totals
// (server/mcp.ts) both use it (F-020-T05). It imports types only, so that Node can load it too.
import type { MapPoint } from '../maps/map-provider';
import type { Place } from './place';
import type { TimeSpent } from './time-spent';
import type { TripDay, TripEndpoint } from './trip';

export interface LegMetrics {
  readonly distanceMetres: number;
  readonly travelMinutes: number;
}

type LocatedSpot = (Place | TripEndpoint) & { readonly location: MapPoint };

/** One leg of a trip before it is routed, on the day it is driven. */
export interface LegEnds {
  readonly day: string;
  readonly from: LocatedSpot;
  readonly to: LocatedSpot;
}

/**
 * The ordered legs: from, each day's stops, then to. A point with no location (a custom name,
 * an unmapped place) is skipped, so the legs join the located points on either side of it.
 * The closing leg belongs to the last day.
 */
export function tripLegEnds(
  from: TripEndpoint | null,
  to: TripEndpoint | null,
  days: readonly TripDay[],
  places: readonly Place[],
): LegEnds[] {
  const legs: LegEnds[] = [];
  let cursor: LocatedSpot | null = null;
  const visit = (day: string, spot: Place | TripEndpoint | null | undefined) => {
    if (!spot?.location) return;
    const located = spot as LocatedSpot;
    if (cursor) legs.push({ day, from: cursor, to: located });
    cursor = located;
  };
  const last = days.at(-1);
  if (!last) return legs;
  visit(last.date, from);
  for (const day of days) {
    for (const placeId of day.stops)
      visit(
        day.date,
        places.find((place) => place.id === placeId),
      );
  }
  visit(last.date, to);
  return legs;
}

export interface TripSums extends LegMetrics {
  /** Time on site of the stops on the days; a place with no time on site adds none. */
  readonly stayMinutes: number;
  readonly totalMinutes: number;
  /** Legs on the days with no metrics: still loading, or the provider could not give them. */
  readonly missingLegs: number;
}

/** Totals for the days in `shown`, or for the whole trip when `shown` is empty. `minutesOf` is `timeSpentMinutes`. */
export function sumTrip(
  legs: readonly { readonly day: string; readonly metrics: LegMetrics | null }[],
  days: readonly TripDay[],
  places: readonly Place[],
  shown: readonly string[],
  minutesOf: (spent: TimeSpent) => number,
): TripSums {
  const isShown = (date: string) => shown.length === 0 || shown.includes(date);
  let distanceMetres = 0;
  let travelMinutes = 0;
  let missingLegs = 0;
  for (const { day, metrics } of legs) {
    if (!isShown(day)) continue;
    if (!metrics) missingLegs++;
    distanceMetres += metrics?.distanceMetres ?? 0;
    travelMinutes += metrics?.travelMinutes ?? 0;
  }
  let stayMinutes = 0;
  for (const day of days) {
    if (!isShown(day.date)) continue;
    for (const placeId of day.stops) {
      const spent = places.find((place) => place.id === placeId)?.timeSpent;
      if (spent) stayMinutes += minutesOf(spent);
    }
  }
  return {
    distanceMetres,
    travelMinutes,
    stayMinutes,
    totalMinutes: travelMinutes + stayMinutes,
    missingLegs,
  };
}

/** 12500 -> "12.5 km", 12000 -> "12 km", 0 -> "0 km". */
export function formatDistanceKm(metres: number): string {
  if (!Number.isFinite(metres) || metres < 0) {
    throw new RangeError(`Not a distance in metres: ${metres}`);
  }
  const tenths = Math.round(metres / 100);
  const km = tenths / 10;
  return `${Number.isInteger(km) ? km.toFixed(0) : km.toFixed(1)} km`;
}
