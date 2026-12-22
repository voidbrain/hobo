import type { Place } from './place';
import type { Trip } from './trip';
import { type TripExport, buildTripExport, exportFileName, toGpx, toKml } from './trip-export';
import { describeExport } from './trip-export-message';

// Invented places and coordinates only.
const SAMPLE: TripExport = {
  name: 'Sample & Co <loop>',
  points: [
    { name: 'Start', location: { lat: 10.5, lng: 20.25 } },
    { name: 'Old "Tower"', location: { lat: 10.75, lng: 20.5 }, notes: 'Bring <water>' },
    { name: 'End', location: { lat: 11, lng: 21 } },
  ],
};

const SAMPLE_GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Hobo" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>Sample &amp; Co &lt;loop&gt;</name>
  </metadata>
  <wpt lat="10.5" lon="20.25">
    <name>Start</name>
  </wpt>
  <wpt lat="10.75" lon="20.5">
    <name>Old &quot;Tower&quot;</name>
  </wpt>
  <wpt lat="11" lon="21">
    <name>End</name>
  </wpt>
  <rte>
    <name>Sample &amp; Co &lt;loop&gt;</name>
    <rtept lat="10.5" lon="20.25">
      <name>Start</name>
    </rtept>
    <rtept lat="10.75" lon="20.5">
      <name>Old &quot;Tower&quot;</name>
    </rtept>
    <rtept lat="11" lon="21">
      <name>End</name>
    </rtept>
  </rte>
</gpx>
`;

const SAMPLE_KML = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Sample &amp; Co &lt;loop&gt;</name>
    <Placemark>
      <name>Start</name>
      <Point><coordinates>20.25,10.5,0</coordinates></Point>
    </Placemark>
    <Placemark>
      <name>Old &quot;Tower&quot;</name>
      <Point><coordinates>20.5,10.75,0</coordinates></Point>
    </Placemark>
    <Placemark>
      <name>End</name>
      <Point><coordinates>21,11,0</coordinates></Point>
    </Placemark>
    <Placemark>
      <name>Route</name>
      <LineString>
        <coordinates>20.25,10.5,0 20.5,10.75,0 21,11,0</coordinates>
      </LineString>
    </Placemark>
  </Document>
</kml>
`;

describe('trip export', () => {
  it('writes GPX waypoints and a route, escaping text', () => {
    expect(toGpx(SAMPLE)).toBe(SAMPLE_GPX);
  });

  it('writes KML placemarks and a route line, with longitude first', () => {
    expect(toKml(SAMPLE)).toBe(SAMPLE_KML);
  });

  it('leaves notes out unless chosen', () => {
    expect(toGpx(SAMPLE)).not.toContain('water');
    expect(toKml(SAMPLE)).not.toContain('water');
    expect(toGpx(SAMPLE, { includeNotes: true })).toContain('<desc>Bring &lt;water&gt;</desc>');
    expect(toKml(SAMPLE, { includeNotes: true })).toContain(
      '<description>Bring &lt;water&gt;</description>',
    );
  });

  it('never writes images', () => {
    const trip = buildTripExport(
      tripOf([['a']]),
      [place('a', 'Cafe', { lat: 1, lng: 2 })].map((p) => ({ ...p, images: ['photo.jpg'] })),
    );
    expect(toGpx(trip, { includeNotes: true })).not.toContain('photo');
    expect(toKml(trip, { includeNotes: true })).not.toContain('photo');
  });

  it('drops control characters that XML forbids', () => {
    const out = toGpx({ name: 'a\u0001b', points: [] });
    expect(out).toContain('<name>ab</name>');
  });

  it('drops lone surrogates and U+FFFE/U+FFFF, keeps paired emoji', () => {
    const out = toGpx({ name: 'a\ud800b\udc00c\uffffd \u{1F600}', points: [] });
    expect(out).toContain('<name>abcd \u{1F600}</name>');
  });

  it('writes coordinates in plain decimal, never an exponent', () => {
    const tiny: TripExport = {
      name: 'Tiny',
      points: [{ name: "Ca' Nova", location: { lat: 0.0000001, lng: -5e-7 } }],
    };
    const gpx = toGpx(tiny);
    expect(gpx).toContain('<wpt lat="0.0000001" lon="-0.0000005">');
    expect(gpx).toContain('<name>Ca&apos; Nova</name>');
    expect(gpx).not.toMatch(/\de-/);
    expect(toKml(tiny)).toContain('<coordinates>-0.0000005,0.0000001,0</coordinates>');
  });

  it('exports a trip with no points as an empty route', () => {
    const empty: TripExport = { name: 'Empty', points: [] };
    expect(toGpx(empty)).not.toContain('<wpt');
    expect(toGpx(empty)).toContain('<rte>\n    <name>Empty</name>\n  </rte>');
    expect(toKml(empty)).not.toContain('<Placemark>');
  });

  it('writes no route line for a single point', () => {
    const one: TripExport = { name: 'One', points: [SAMPLE.points[0]] };
    expect(toKml(one)).not.toContain('LineString');
    expect(toGpx(one).match(/<rtept /g)).toHaveLength(1);
  });
});

describe('buildTripExport', () => {
  it('never carries the private notes of a place, even with notes chosen (F-008-T07)', () => {
    const secret = {
      ...place('a', 'Alpha', { lat: 1, lng: 2 }),
      notes: 'Open 9-17',
      privateNotes: 'Spare key under the blue pot',
    };
    const built = buildTripExport(tripOf([['a']]), [secret]);
    for (const out of [
      toGpx(built, { includeNotes: true }),
      toKml(built, { includeNotes: true }),
    ]) {
      expect(out).toContain('Open 9-17');
      expect(out).not.toContain('Spare key');
    }
  });

  it('orders start, stops by day, then end, skipping places without a location', () => {
    const places = [
      place('a', 'Alpha', { lat: 1, lng: 2 }),
      place('b', 'Beta', null),
      place('c', 'Gamma', { lat: 3, lng: 4 }),
    ];
    const trip = tripOf([['c'], ['b', 'a', 'missing']]);
    const built = buildTripExport(trip, places);
    expect(built.name).toBe('Sample trip');
    expect(built.points.map((p) => p.name)).toEqual(['Home', 'Gamma', 'Alpha', 'Home']);
  });

  it('leaves out what it is told to, at the ends and among the stops', () => {
    const places = [
      place('a', 'Alpha', { lat: 1, lng: 2 }),
      place('h', 'Home', { lat: 0, lng: 0 }),
    ];
    const built = buildTripExport(tripOf([['a', 'h'], []]), places, (spot) => spot.name === 'Home');
    expect(built.points.map((p) => p.name)).toEqual(['Alpha']);
  });
});

describe('describeExport', () => {
  const at = { lat: 1, lng: 2 };
  const end = (name: string, location: Place['location'] = at) => ({
    name,
    location,
    placeId: null,
  });
  const home = end('Willow House', { lat: 5, lng: 6 });
  const quay = { ...place('q', 'Quay', at), notes: 'Ask at the willow  house' };
  const say = (trip: Partial<Trip>, more: object = {}) =>
    describeExport({
      file: 'Trip.gpx',
      points: 2,
      trip: { ...tripOf([['q'], []]), from: null, to: null, ...trip },
      places: [quay],
      home,
      isHome: (spot) => spot.name === 'Willow House',
      includeHome: false,
      includeNotes: false,
      ...more,
    });

  it('names a start and an end without a location, not only the stops', () => {
    expect(say({ from: end('Camp', null), to: end('Inn', null) }, { places: [] })).toBe(
      'Trip.gpx was downloaded, with 2 points. Without a location, so not in the file: the start, the end, 1 stop.',
    );
  });

  it('says that home is left out, or that it is in the file', () => {
    expect(say({ from: home })).toBe('Trip.gpx was downloaded, with 2 points. Left out: home.');
    expect(say({ from: home }, { includeHome: true })).toBe(
      'Trip.gpx was downloaded, with 2 points. Home is in the file, with its exact point.',
    );
  });

  it('says which ends are in the file when no home is chosen', () => {
    const none = { home: null, isHome: () => false };
    expect(say({ from: end('A'), to: end('B') }, none)).toContain(
      'No home is chosen in Places, so the start and end are included.',
    );
    expect(say({ to: end('B') }, none)).toContain(
      'No home is chosen in Places, so the end is included.',
    );
    expect(say({}, none)).toBe('Trip.gpx was downloaded, with 2 points.');
  });

  it("warns where home's name is still in the file", () => {
    expect(say({ name: 'Willow house to sea' })).toContain(
      "Home's name is still in the file: in the trip's name, also in the file name.",
    );
    expect(say({ from: home }, { includeNotes: true })).toContain(
      "Home's name is still in the file: in the notes of Quay.",
    );
    expect(say({ from: home })).not.toContain('still in the file');
    expect(say({ to: end('Gate of Willow House') })).toContain(
      "Home's name is still in the file: in the name of Gate of Willow House.",
    );
    expect(say({ name: 'Willow House', from: home }, { includeHome: true })).not.toContain(
      'still in the file',
    );
  });
});

describe('exportFileName', () => {
  it('keeps the trip name, without what a file name cannot hold', () => {
    expect(exportFileName('Coast Loop', 'gpx')).toBe('Coast Loop.gpx');
    expect(exportFileName('../Alps: 5/12\n"north"', 'kml')).toBe('Alps 5 12 north.kml');
    expect(exportFileName(' /:. ', 'gpx')).toBe('trip.gpx');
    expect(exportFileName('x'.repeat(200), 'gpx')).toBe(`${'x'.repeat(80)}.gpx`);
  });
});

function place(id: string, name: string, location: Place['location']): Place {
  return {
    id,
    name,
    description: '',
    images: [],
    category: null,
    tags: [],
    notes: '',
    privateNotes: '',
    location,
    timeSpent: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function tripOf(stopsByDay: string[][]): Trip {
  const home = { name: 'Home', location: { lat: 0, lng: 0 }, placeId: null };
  const days = stopsByDay.map((stops, i) => ({ date: `2026-05-0${i + 1}`, stops }));
  return {
    id: 't1',
    name: 'Sample trip',
    startDate: '2026-05-01',
    endDate: '2026-05-02',
    from: home,
    to: home,
    days,
    variants: [{ id: 'v1', name: 'Plan 1', days }],
    activeVariantId: 'v1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}
