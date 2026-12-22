// Framework-free domain code: no Angular imports (eslint and check:conventions enforce it).
import type { MapPoint } from '../maps/map-provider';
import type { Place } from './place';
import type { TripEndpoint } from './trip';

/** A saved place (`id`) or a trip's start or end (`placeId`). */
export type Spot = { name: string; location: MapPoint | null } & (
  { id: string } | { placeId: string | null }
);

/** Home's name as someone types it: capitals and extra spaces do not make it another place. */
const plain = (name: string) => name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

/** Whether a text the owner wrote, such as a trip's name or a note, has home's name in it. */
export function mentionsHome(text: string, home: TripEndpoint | null): boolean {
  return home !== null && plain(text).includes(plain(home.name));
}

/**
 * The one meaning of home, for NERV's answers (F-003-T05) and for exported files (F-008-T08): the place chosen as home,
 * anything at its exact point, and anything with its name wherever it is. Hiding one of them and giving another away
 * would tell where home is. `places` are the saved ones: a trip's end keeps the name it was saved with, its place may
 * have another now. `keyOf` is `formatPointKey`, passed in because Node cannot load an import without an extension.
 */
export function homeCheck(
  home: TripEndpoint | null,
  places: readonly Pick<Place, 'id' | 'name' | 'location'>[],
  keyOf: (point: MapPoint) => string,
): (spot: Spot) => boolean {
  if (!home) return () => false;
  const saved = new Map(places.map((place) => [place.id, place]));
  const homeKey = home.location && keyOf(home.location);
  return (spot) => {
    const id = 'id' in spot ? spot.id : spot.placeId;
    if (id !== null && id === home.placeId) return true;
    const place = id === null ? undefined : saved.get(id);
    return [spot, ...(place ? [place] : [])].some(
      ({ name, location }) =>
        (location && keyOf(location) === homeKey) || plain(name) === plain(home.name),
    );
  };
}
