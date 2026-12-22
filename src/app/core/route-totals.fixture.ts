import type { RouteRequest, RouteResult } from '../maps/map-provider';
import type { Place } from './place';
import type { TripDay, TripEndpoint } from './trip';

// One invented trip for the test of the Trips page's totals (trip-legs.spec.ts) and of NERV's trip_totals
// (server/trip-totals.test.ts): both must give `expectedTotals` (F-020-T05). No home, because trip_totals rounds there.

const place = (id: string, lat: number | null, timeSpent: Place['timeSpent']): Place => ({
  id,
  name: id,
  description: '',
  category: null,
  tags: [],
  images: [],
  notes: '',
  privateNotes: '',
  location: lat === null ? null : { lat, lng: 9 },
  timeSpent,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});
const end = (name: string, lat: number): TripEndpoint => ({
  name,
  location: { lat, lng: 9 },
  placeId: null,
});

export const totalsPlaces: Place[] = [
  place('mill', 45.1, '2h'),
  place('unmapped', null, 'half-day'),
  place('weir', 45.3, null),
  place('quay', 45.4, '2h'),
];
export const totalsFrom = end('Station', 45);
export const totalsTo = end('Pier', 45.5);
/** A stop without a location, a day without stops, two stops on one point, and a leg without an answer (weir to quay). */
export const totalsDays: TripDay[] = [
  { date: '2026-09-05', stops: ['mill', 'unmapped', 'weir'] },
  { date: '2026-09-06', stops: [] },
  { date: '2026-09-07', stops: ['weir', 'quay'] },
];

const ROUTES: Record<string, readonly [number, number]> = {
  '45>45.1': [10_000, 11],
  '45.1>45.3': [20_000, 23],
  '45.4>45.5': [12_000, 13],
};
export async function totalsRoute({ from, to }: RouteRequest): Promise<RouteResult> {
  const leg = ROUTES[`${from.lat}>${to.lat}`];
  if (!leg) throw new Error(`no route from ${from.lat} to ${to.lat}`);
  return {
    provider: 'invented',
    profile: 'driving-car',
    from,
    to,
    distanceMetres: leg[0],
    travelMinutes: leg[1],
    geometry: [],
  };
}

/** By day, then the whole trip. */
export const expectedTotals = {
  '2026-09-05': {
    distanceMetres: 30_000,
    travelMinutes: 34,
    stayMinutes: 360,
    totalMinutes: 394,
    missingLegs: 0,
  },
  '2026-09-06': {
    distanceMetres: 0,
    travelMinutes: 0,
    stayMinutes: 0,
    totalMinutes: 0,
    missingLegs: 0,
  },
  '2026-09-07': {
    distanceMetres: 12_000,
    travelMinutes: 13,
    stayMinutes: 120,
    totalMinutes: 133,
    missingLegs: 1,
  },
  trip: {
    distanceMetres: 42_000,
    travelMinutes: 47,
    stayMinutes: 480,
    totalMinutes: 527,
    missingLegs: 1,
  },
};
