import type { Place } from '../src/app/core/place.ts';
import type { TripEndpoint } from '../src/app/core/trip.ts';
import { formatPointKey, type MapPoint } from '../src/app/maps/map-provider.ts';

// What an MCP answer may say of the owner's home (F-003-T05): that it is Home, nothing else.
const HOME_NAME = 'Home';
/** A leg with home at either end is rounded to these steps, and never to less than one: next door reads like the next town. */
const HOME_LEG_METRES = 10_000;
const HOME_LEG_MINUTES = 15;

type Leg = { distanceMetres: number; travelMinutes: number };

const samePoint = (a: MapPoint | null | undefined, b: MapPoint | null | undefined) =>
  !!a && !!b && formatPointKey(a) === formatPointKey(b);

const roundToStep = (value: number, step: number) =>
  Math.max(step, Math.round(value / step) * step);

/** Home's name as someone types it: capitals and extra spaces do not make it another place. */
const sameName = (a: string, b: string) => {
  const plain = (name: string) => name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
  return plain(a) === plain(b);
};

/** A saved place (`id`) or a trip's start or end (`placeId`). */
type Spot = { name: string; location: MapPoint | null } & (
  { id: string } | { placeId: string | null }
);

/** `places` are the saved ones: a trip's end keeps the name it was saved with, its place may have another now. */
export function homePrivacy(home: TripEndpoint | null, places: readonly Place[]) {
  const saved = new Map(places.map((place) => [place.id, place]));
  /**
   * The one meaning of home for every answer: the place chosen as home, anything at its exact point, and anything
   * with its name wherever it is. An answer that hid one of them and gave another away would tell where home is.
   */
  const isHome = (spot: Spot): boolean => {
    if (!home) return false;
    const id = 'id' in spot ? spot.id : spot.placeId;
    if (id !== null && id === home.placeId) return true;
    const place = id === null ? undefined : saved.get(id);
    return [spot, ...(place ? [place] : [])].some(
      ({ name, location }) => samePoint(location, home.location) || sameName(name, home.name),
    );
  };

  return {
    isHome,
    placeName: (place: Place) => (isHome(place) ? HOME_NAME : place.name),
    place: (place: Place): Place & { isHome?: true } =>
      isHome(place)
        ? {
            ...place,
            name: HOME_NAME,
            description: '',
            category: null,
            tags: [],
            images: [],
            notes: '',
            privateNotes: '',
            location: null,
            timeSpent: null,
            isHome: true,
          }
        : place,
    end: (end: TripEndpoint | null): (TripEndpoint & { isHome?: true }) | null =>
      end && isHome(end)
        ? { name: HOME_NAME, location: null, placeId: end.placeId, isHome: true }
        : end,
    leg: (leg: Leg): Leg => ({
      distanceMetres: roundToStep(leg.distanceMetres, HOME_LEG_METRES),
      travelMinutes: roundToStep(leg.travelMinutes, HOME_LEG_MINUTES),
    }),
  };
}
