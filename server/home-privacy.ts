import { homeCheck } from '../src/app/core/home.ts';
import type { Place } from '../src/app/core/place.ts';
import type { TripEndpoint } from '../src/app/core/trip.ts';
import { formatPointKey } from '../src/app/maps/map-provider.ts';

// What an MCP answer may say of the owner's home (F-003-T05): that it is Home, nothing else.
const HOME_NAME = 'Home';
/** A leg with home at either end is rounded to these steps, and never to less than one: next door reads like the next town. */
const HOME_LEG_METRES = 10_000;
const HOME_LEG_MINUTES = 15;

type Leg = { distanceMetres: number; travelMinutes: number };

const roundToStep = (value: number, step: number) =>
  Math.max(step, Math.round(value / step) * step);

export function homePrivacy(home: TripEndpoint | null, places: readonly Place[]) {
  const isHome = homeCheck(home, places, formatPointKey);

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
