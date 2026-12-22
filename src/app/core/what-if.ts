// Framework-free what-if (F-005): another stop order or a subset of stops, without touching the saved plan.
import type { TripDay } from './trip';

/** A scratch change to a saved plan: a new stop order on some days, and stops left out. */
export interface WhatIfChange {
  /** By day: the day's place ids in the new order; it must hold exactly that day's stops. */
  readonly order?: ReadonlyMap<string, readonly string[]>;
  /** Place ids left out of the scenario, on every day. */
  readonly omit?: ReadonlySet<string>;
}

function reorderDay(day: TripDay, order: readonly string[] | undefined): readonly string[] {
  if (!order) return day.stops;
  const remaining = [...day.stops];
  for (const placeId of order) {
    const index = remaining.indexOf(placeId);
    if (index < 0) throw new RangeError(`Stop ${placeId} is not on ${day.date}`);
    remaining.splice(index, 1);
  }
  if (remaining.length > 0) {
    throw new RangeError(`The new order of ${day.date} leaves out ${remaining[0]!}`);
  }
  return order;
}

/** The scenario on the trip editor's days: each day reordered, then the omitted stops left out. */
export function whatIfDays(days: readonly TripDay[], change: WhatIfChange): TripDay[] {
  return days.map((day) => ({
    date: day.date,
    stops: reorderDay(day, change.order?.get(day.date)).filter((id) => !change.omit?.has(id)),
  }));
}
