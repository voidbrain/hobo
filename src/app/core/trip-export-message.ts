// Framework-free domain code: no Angular imports (eslint and check:conventions enforce it).
import { mentionsHome, type Spot } from './home';
import type { Place } from './place';
import type { Trip, TripEndpoint } from './trip';

/** The places of a trip's stops, in order; undefined for one that is gone. */
export function tripStops(trip: Trip, places: readonly Place[]): (Place | undefined)[] {
  const byId = new Map(places.map((place) => [place.id, place]));
  return trip.days.flatMap((day) => day.stops.map((id) => byId.get(id)));
}

/**
 * What a downloaded file holds and what it does not: the file is made to be passed on, so its owner must know whether
 * home is in it, and where home's name still is (F-008-T08).
 */
export function describeExport(options: {
  file: string;
  points: number;
  trip: Trip;
  places: readonly Place[];
  home: TripEndpoint | null;
  isHome: (spot: Spot) => boolean;
  includeHome: boolean;
  includeNotes: boolean;
}): string {
  const { file, points, trip, home, isHome, includeHome, includeNotes } = options;
  const stops = tripStops(trip, options.places);
  const ends = [
    { label: 'start', spot: trip.from },
    { label: 'end', spot: trip.to },
  ];
  const isOut = (spot: Spot) => !includeHome && isHome(spot);
  const homes = [trip.from, trip.to, ...stops].filter((spot) => spot && isHome(spot));
  const said = [`${file} was downloaded, with ${points} ${points === 1 ? 'point' : 'points'}.`];

  if (homes.length && !includeHome) said.push('Left out: home.');
  if (includeHome && homes.some((spot) => spot?.location))
    said.push('Home is in the file, with its exact point.');
  const placed = ends.filter(({ spot }) => spot?.location).map(({ label }) => label);
  if (!home && placed.length)
    said.push(
      `No home is chosen in Places, so the ${placed.join(' and ')} ${placed.length === 1 ? 'is' : 'are'} included.`,
    );

  const unplacedStops = stops.filter(
    (place) => !place?.location && !(place && isOut(place)),
  ).length;
  const unplaced = [
    ...ends
      .filter(({ spot }) => spot && !spot.location && !isOut(spot))
      .map(({ label }) => `the ${label}`),
    ...(unplacedStops ? [`${unplacedStops} ${unplacedStops === 1 ? 'stop' : 'stops'}`] : []),
  ];
  if (unplaced.length) said.push(`Without a location, so not in the file: ${unplaced.join(', ')}.`);

  if (!includeHome) {
    const shown = [trip.from, ...stops, trip.to].filter((spot) => spot?.location && !isOut(spot));
    const noted = includeNotes ? stops.filter((p) => p?.location && !isOut(p)) : [];
    const named = [
      ...(mentionsHome(trip.name, home) ? ["the trip's name, also in the file name"] : []),
      ...shown
        .filter((spot) => mentionsHome(spot!.name, home))
        .map((spot) => `the name of ${spot!.name}`),
      ...noted
        .filter((place) => mentionsHome(place!.notes, home))
        .map((place) => `the notes of ${place!.name}`),
    ];
    if (named.length)
      said.push(`Home's name is still in the file: in ${[...new Set(named)].join(', in ')}.`);
  }
  return said.join(' ');
}
