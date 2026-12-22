import type { Place } from '../src/app/core/place.ts';
import type { TripEndpoint } from '../src/app/core/trip.ts';
import { formatPointKey, type MapPoint } from '../src/app/maps/map-provider.ts';

// What an MCP answer may say of the owner's home (F-003-T05): that it is Home, nothing else.
const HOME_NAME = 'Home';
/** A leg to or from home is rounded to these steps, and never to less than one: next door reads like the next town. */
const HOME_LEG_METRES = 10_000;
const HOME_LEG_MINUTES = 15;

type Leg = { distanceMetres: number; travelMinutes: number };

const samePoint = (a: MapPoint | null | undefined, b: MapPoint | null | undefined) =>
  !!a && !!b && formatPointKey(a) === formatPointKey(b);

const roundToStep = (value: number, step: number) =>
  Math.max(step, Math.round(value / step) * step);

export function homePrivacy(home: TripEndpoint | null) {
  const isHomePoint = (point: MapPoint | null | undefined) => samePoint(point, home?.location);
  /** The place chosen as home, or another one saved at the same point. */
  const isHomePlace = (place: Pick<Place, 'id' | 'location'>) =>
    home !== null && (place.id === home.placeId || isHomePoint(place.location));
  /** A trip end that is home: the same place, the same point, or home's name with no place behind it. */
  const isHomeEnd = (end: TripEndpoint) =>
    home !== null &&
    ((end.placeId !== null && end.placeId === home.placeId) ||
      isHomePoint(end.location) ||
      (end.placeId === null && end.name === home.name));

  return {
    isHomePoint,
    placeName: (place: Place) => (isHomePlace(place) ? HOME_NAME : place.name),
    place: (place: Place): Place & { isHome?: true } =>
      isHomePlace(place)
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
      end && isHomeEnd(end)
        ? { name: HOME_NAME, location: null, placeId: end.placeId, isHome: true }
        : end,
    leg: (leg: Leg): Leg => ({
      distanceMetres: roundToStep(leg.distanceMetres, HOME_LEG_METRES),
      travelMinutes: roundToStep(leg.travelMinutes, HOME_LEG_MINUTES),
    }),
  };
}
