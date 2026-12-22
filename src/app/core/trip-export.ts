// Framework-free domain code: no Angular imports (eslint and check:conventions enforce it).
import type { MapPoint } from '../maps/map-provider';
import type { Spot } from './home';
import type { Place } from './place';
import type { Trip, TripEndpoint } from './trip';

/** One named point of an exported trip. */
export interface ExportPoint {
  name: string;
  location: MapPoint;
  /** The owner's notes; written to a file only when `includeNotes` is chosen. */
  notes?: string;
}

/** What the serializers read: the trip name and its points in travel order (start, stops, end). */
export interface TripExport {
  name: string;
  points: ExportPoint[];
}

export interface ExportOptions {
  /** Write each point's notes as its description. Off by default; photos are never exported. */
  includeNotes?: boolean;
}

function endpointPoint(endpoint: TripEndpoint | null): ExportPoint[] {
  return endpoint?.location ? [{ name: endpoint.name, location: endpoint.location }] : [];
}

/**
 * Orders a trip's start, stops and end as export points. Places without a location
 * and stop ids with no matching place are skipped: a navigation app cannot show them.
 * Whatever `isLeftOut` names is skipped too, such as the owner's home.
 */
export function buildTripExport(
  trip: Trip,
  places: readonly Place[],
  isLeftOut: (spot: Spot) => boolean = () => false,
): TripExport {
  const byId = new Map(places.map((p) => [p.id, p]));
  const end = (endpoint: TripEndpoint | null) =>
    endpoint && isLeftOut(endpoint) ? [] : endpointPoint(endpoint);
  const stops: ExportPoint[] = [];
  for (const day of trip.days) {
    for (const id of day.stops) {
      const place = byId.get(id);
      if (place?.location && !isLeftOut(place)) {
        stops.push({ name: place.name, location: place.location, notes: place.notes });
      }
    }
  }
  return {
    name: trip.name,
    points: [...end(trip.from), ...stops, ...end(trip.to)],
  };
}

/** The trip's name as a file name any system takes; `trip` when nothing of it is left. */
export function exportFileName(tripName: string, extension: 'gpx' | 'kml'): string {
  const name = tripName
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[. ]+/, '')
    .slice(0, 80)
    .replace(/[. ]+$/, '');
  return `${name || 'trip'}.${extension}`;
}

// Characters XML 1.0 forbids: control characters (tab, line feed and carriage return are allowed),
// U+FFFE, U+FFFF and surrogates that are not part of a pair.
const XML_FORBIDDEN =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

/** A coordinate in plain decimal (GPX's xsd:decimal has no exponent), at most 7 places (about 1 cm). */
function coord(value: number): string {
  const text = value.toFixed(7).replace(/\.?0+$/, '');
  return text === '-0' ? '0' : text;
}

function xml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(XML_FORBIDDEN, '');
}

function description(point: ExportPoint, options: ExportOptions, tag: string, pad: string): string {
  const notes = options.includeNotes ? point.notes?.trim() : '';
  return notes ? `\n${pad}<${tag}>${xml(notes)}</${tag}>` : '';
}

/** GPX 1.1: one waypoint per point and one route through them in order. */
export function toGpx(trip: TripExport, options: ExportOptions = {}): string {
  const wpt = (tag: string, point: ExportPoint, pad: string) =>
    `${pad}<${tag} lat="${coord(point.location.lat)}" lon="${coord(point.location.lng)}">\n` +
    `${pad}  <name>${xml(point.name)}</name>${description(point, options, 'desc', pad + '  ')}\n` +
    `${pad}</${tag}>\n`;
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<gpx version="1.1" creator="Hobo" xmlns="http://www.topografix.com/GPX/1/1">\n' +
    `  <metadata>\n    <name>${xml(trip.name)}</name>\n  </metadata>\n` +
    trip.points.map((p) => wpt('wpt', p, '  ')).join('') +
    `  <rte>\n    <name>${xml(trip.name)}</name>\n` +
    trip.points.map((p) => wpt('rtept', p, '    ')).join('') +
    '  </rte>\n</gpx>\n'
  );
}

/** KML 2.2: one placemark per point and one line placemark for the route. */
export function toKml(trip: TripExport, options: ExportOptions = {}): string {
  const placemarks = trip.points
    .map(
      (p) =>
        `    <Placemark>\n      <name>${xml(p.name)}</name>${description(p, options, 'description', '      ')}\n` +
        `      <Point><coordinates>${coord(p.location.lng)},${coord(p.location.lat)},0</coordinates></Point>\n` +
        '    </Placemark>\n',
    )
    .join('');
  const line =
    trip.points.length >= 2
      ? '    <Placemark>\n      <name>Route</name>\n      <LineString>\n        <coordinates>' +
        trip.points.map((p) => `${coord(p.location.lng)},${coord(p.location.lat)},0`).join(' ') +
        '</coordinates>\n      </LineString>\n    </Placemark>\n'
      : '';
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<kml xmlns="http://www.opengis.net/kml/2.2">\n  <Document>\n' +
    `    <name>${xml(trip.name)}</name>\n` +
    placemarks +
    line +
    '  </Document>\n</kml>\n'
  );
}
