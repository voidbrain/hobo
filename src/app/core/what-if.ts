// Framework-free what-if evaluation (F-005-T01): score another stop order or a subset of stops
// from cached legs, without touching the saved plan.
import {
  type LegMetrics,
  type MissingLeg,
  type RouteDay,
  type RoutePlan,
  type TripRouteTotals,
  computeTripTotals,
} from './route-totals';
import type { TripDay } from './trip';

/** A scratch change to a saved plan: a new stop order on some days, and stops left out. */
export interface WhatIfChange {
  /** By day: the day's place ids in the new order; it must hold exactly that day's stops. */
  readonly order?: ReadonlyMap<string, readonly string[]>;
  /** Place ids left out of the scenario, on every day. */
  readonly omit?: ReadonlySet<string>;
}

export interface WhatIfEvaluation {
  /** The scenario as a new plan; the saved plan is never changed. */
  readonly plan: RoutePlan;
  readonly totals: TripRouteTotals;
  /** Legs the cache does not have yet. */
  readonly missingLegs: readonly MissingLeg[];
  /** The distinct points of the missing legs, in first-seen order: one matrix request covers them all. */
  readonly matrixPoints: readonly string[];
}

function reorderDay(day: RouteDay, order: readonly string[] | undefined): RouteDay {
  if (!order) return { day: day.day, stops: [...day.stops] };
  const remaining = [...day.stops];
  const stops = order.map((placeId) => {
    const index = remaining.findIndex((stop) => stop.placeId === placeId);
    if (index < 0) throw new RangeError(`Stop ${placeId} is not on ${day.day}`);
    return remaining.splice(index, 1)[0]!;
  });
  if (remaining.length > 0) {
    throw new RangeError(`The new order of ${day.day} leaves out ${remaining[0]!.placeId}`);
  }
  return { day: day.day, stops };
}

/** The scenario as a new plan: each day reordered, then the omitted stops left out. */
export function applyWhatIf(plan: RoutePlan, change: WhatIfChange): RoutePlan {
  const omit = change.omit ?? new Set<string>();
  return {
    from: plan.from,
    to: plan.to,
    days: plan.days.map((day) => {
      const reordered = reorderDay(day, change.order?.get(day.day));
      return { day: day.day, stops: reordered.stops.filter((stop) => !omit.has(stop.placeId)) };
    }),
  };
}

/** Totals of the scenario from the legs known so far, and the points one matrix request needs for the rest. */
export function evaluateWhatIf(
  plan: RoutePlan,
  change: WhatIfChange,
  legs: ReadonlyMap<string, LegMetrics>,
): WhatIfEvaluation {
  const scenario = applyWhatIf(plan, change);
  const totals = computeTripTotals(scenario, legs);
  const points = new Set<string>();
  for (const leg of totals.missingLegs) {
    points.add(leg.from);
    points.add(leg.to);
  }
  return { plan: scenario, totals, missingLegs: totals.missingLegs, matrixPoints: [...points] };
}

/** The scenario on the trip editor's days (F-005-T02): stays do not change km or time, so none are carried. */
export function whatIfDays(days: readonly TripDay[], change: WhatIfChange): TripDay[] {
  const plan = applyWhatIf(
    {
      from: '',
      to: '',
      days: days.map((day) => ({
        day: day.date,
        stops: day.stops.map((placeId) => ({ placeId, stayMinutes: 0 })),
      })),
    },
    change,
  );
  return plan.days.map((day) => ({ date: day.day, stops: day.stops.map((stop) => stop.placeId) }));
}
