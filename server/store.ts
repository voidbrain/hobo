import { randomBytes, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { ImageAttribution, Place, PlaceFields, PlacePatch } from '../src/app/core/place.ts';
import { reassignPlaceTaxonomy, type TaxonomyChange } from '../src/app/core/place-taxonomy.ts';
import {
  activeVariant,
  applyTripPatchToVariants,
  firstVariant,
  type HoboSettings,
  type Trip,
  type TripEndpoint,
  type TripFields,
  type TripPatch,
  type TripVariant,
} from '../src/app/core/trip.ts';
import {
  nonNegativeWhole,
  toLegCacheColumns,
  type CachedLeg,
  type LegCache,
  type MapPoint,
  type TravelProfile,
} from '../src/app/maps/map-provider.ts';
import { LOCK_WAIT_MS } from './backup.ts';

export interface Share {
  /** 256 random bits, base64url: the secret in /s/<token>. */
  token: string;
  tripId: string;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

/** A write tool's first answer, kept by its requestId so a repeat writes nothing (F-018-T01 contract). */
export interface WriteRequest {
  tool: string;
  requestId: string;
  answer: unknown;
}

/** What hobo_add_place_to_trip answers (docs/DESIGN.md, "Write tools"). */
export interface AddedStop {
  tripId: string;
  placeId: string;
  placeCreated: boolean;
  day: string;
  position: number;
}

/** Places, trips, settings and leg cache on the owner's machine. Input is validated by the caller. */
export interface PlaceStore extends LegCache {
  list(): Place[];
  get(id: string): Place | undefined;
  create(fields: PlaceFields): Place;
  update(id: string, patch: PlacePatch): Place | undefined;
  reassignTaxonomy(change: TaxonomyChange): Place[];
  remove(id: string): boolean;
  getSettings(): HoboSettings;
  updateSettings(patch: Partial<HoboSettings>): HoboSettings;
  listTrips(): Trip[];
  getTrip(id: string): Trip | undefined;
  createTrip(fields: TripFields): Trip;
  updateTrip(id: string, patch: TripPatch): Trip | undefined;
  /** Replaces the variants and the active one of a trip; the caller validated them with the core helpers. */
  setTripVariants(id: string, variants: TripVariant[], activeVariantId: string): Trip | undefined;
  removeTrip(id: string): boolean;
  /** A read-only share link (F-008-T04); undefined when the trip does not exist. */
  createShare(tripId: string, expiresAt: string | null): Share | undefined;
  listShares(tripId: string): Share[];
  getShare(token: string): Share | undefined;
  /** Revokes a share; false when it is unknown. Revoking twice keeps the first time. */
  revokeShare(token: string): boolean;
  unknownPlaceIds(ids: readonly string[]): string[];
  /** The first answer of a write tool for this requestId, if it ran. */
  requestAnswer(tool: string, requestId: string): unknown;
  /** Appends an image to a place with its attribution and keeps the request's answer, in one transaction. */
  addAttributedImage(
    placeId: string,
    image: string,
    attribution: ImageAttribution,
    request: WriteRequest,
  ): Place | undefined;
  /**
   * Appends a stop to one day of a trip's active plan, first creating the place when `place` is new
   * fields, and keeps the request's answer, in one transaction (F-018-T02). Undefined when the trip or
   * the saved place is gone; the caller checked the day and the day's room.
   */
  addStopToTrip(
    tripId: string,
    day: string,
    place: { placeId: string } | { fields: PlaceFields },
    request: { tool: string; requestId: string },
  ): AddedStop | undefined;
  imageAttribution(image: string): ImageAttribution | undefined;
  /** Drops the attribution of images that left their place. */
  removeImageAttributions(images: readonly string[]): void;
  close(): void;
}

// PRAGMA user_version records which of these have run; append a migration, never edit one.
const MIGRATIONS = [
  `CREATE TABLE places (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    images TEXT NOT NULL,
    category TEXT,
    tags TEXT NOT NULL,
    notes TEXT NOT NULL,
    lat REAL,
    lng REAL,
    time_spent TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  ) STRICT`,
  `CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  ) STRICT;
  CREATE TABLE trips (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    from_point TEXT,
    to_point TEXT,
    days TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  ) STRICT`,
  `CREATE TABLE leg_cache (
    provider TEXT NOT NULL,
    profile TEXT NOT NULL,
    from_key TEXT NOT NULL,
    to_key TEXT NOT NULL,
    from_lat REAL NOT NULL,
    from_lng REAL NOT NULL,
    to_lat REAL NOT NULL,
    to_lng REAL NOT NULL,
    distance_metres INTEGER NOT NULL,
    travel_minutes INTEGER NOT NULL,
    geometry TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (provider, profile, from_key, to_key)
  ) STRICT`,
  // Variants (F-006-T01): `days` moves into a JSON list of variants; each existing trip keeps its plan as "Plan 1".
  `ALTER TABLE trips ADD COLUMN variants TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE trips ADD COLUMN active_variant TEXT NOT NULL DEFAULT '';
  UPDATE trips SET variants = json_array(json_object('id', lower(hex(randomblob(16))), 'name', 'Plan 1', 'days', json(days)));
  UPDATE trips SET active_variant = json_extract(variants, '$[0].id');
  ALTER TABLE trips DROP COLUMN days`,
  // Read-only share links (F-008-T04).
  `CREATE TABLE shares (
    token TEXT PRIMARY KEY,
    trip_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT,
    revoked_at TEXT
  ) STRICT`,
  // Private notes, never shared (F-008-T07).
  `ALTER TABLE places ADD COLUMN private_notes TEXT NOT NULL DEFAULT ''`,
  // Image attribution and write-tool answers by requestId (F-018-T03).
  `CREATE TABLE image_attributions (
    image TEXT PRIMARY KEY,
    place_id TEXT NOT NULL,
    source TEXT NOT NULL,
    licence TEXT NOT NULL,
    author TEXT NOT NULL,
    url TEXT NOT NULL,
    created_at TEXT NOT NULL
  ) STRICT;
  CREATE TABLE write_requests (
    tool TEXT NOT NULL,
    request_id TEXT NOT NULL,
    answer TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (tool, request_id)
  ) STRICT`,
];

interface PlaceRow {
  id: string;
  name: string;
  description: string;
  images: string;
  category: string | null;
  tags: string;
  notes: string;
  private_notes: string;
  lat: number | null;
  lng: number | null;
  time_spent: string | null;
  created_at: string;
  updated_at: string;
}

interface TripRow {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  from_point: string | null;
  to_point: string | null;
  variants: string;
  active_variant: string;
  created_at: string;
  updated_at: string;
}

interface ShareRow {
  token: string;
  trip_id: string;
  created_at: string;
  expires_at: string | null;
  revoked_at: string | null;
}

interface LegCacheRow {
  provider: string;
  profile: string;
  from_key: string;
  to_key: string;
  from_lat: number;
  from_lng: number;
  to_lat: number;
  to_lng: number;
  distance_metres: number;
  travel_minutes: number;
  geometry: string;
  updated_at: string;
}

const toPlace = (row: PlaceRow): Place => ({
  id: row.id,
  name: row.name,
  description: row.description,
  images: JSON.parse(row.images) as string[],
  category: row.category,
  tags: JSON.parse(row.tags) as string[],
  notes: row.notes,
  privateNotes: row.private_notes,
  location: row.lat === null || row.lng === null ? null : { lat: row.lat, lng: row.lng },
  timeSpent: row.time_spent as Place['timeSpent'],
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const toPlaceParams = (p: Place) => ({
  id: p.id,
  name: p.name,
  description: p.description,
  images: JSON.stringify(p.images),
  category: p.category,
  tags: JSON.stringify(p.tags),
  notes: p.notes,
  private_notes: p.privateNotes,
  lat: p.location?.lat ?? null,
  lng: p.location?.lng ?? null,
  time_spent: p.timeSpent,
  created_at: p.createdAt,
  updated_at: p.updatedAt,
});

const storedTrip = (row: TripRow): Trip => {
  const variants = JSON.parse(row.variants) as TripVariant[];
  const active = activeVariant(variants, row.active_variant);
  return {
    id: row.id,
    name: row.name,
    startDate: row.start_date,
    endDate: row.end_date,
    from: row.from_point === null ? null : (JSON.parse(row.from_point) as TripEndpoint),
    to: row.to_point === null ? null : (JSON.parse(row.to_point) as TripEndpoint),
    days: active.days,
    variants,
    activeVariantId: active.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const toTripParams = (t: Trip) => ({
  id: t.id,
  name: t.name,
  start_date: t.startDate,
  end_date: t.endDate,
  from_point: t.from === null ? null : JSON.stringify(t.from),
  to_point: t.to === null ? null : JSON.stringify(t.to),
  variants: JSON.stringify(t.variants),
  active_variant: t.activeVariantId,
  created_at: t.createdAt,
  updated_at: t.updatedAt,
});

const toCachedLeg = (row: LegCacheRow): CachedLeg => ({
  provider: row.provider,
  profile: row.profile as TravelProfile,
  fromKey: row.from_key,
  toKey: row.to_key,
  from: { lat: row.from_lat, lng: row.from_lng },
  to: { lat: row.to_lat, lng: row.to_lng },
  distanceMetres: row.distance_metres,
  travelMinutes: row.travel_minutes,
  geometry: JSON.parse(row.geometry) as MapPoint[],
  updatedAt: row.updated_at,
});

function stripPlaceFromEndpoint(ep: TripEndpoint | null, placeId: string): TripEndpoint | null {
  if (!ep || ep.placeId !== placeId) return ep;
  return { ...ep, placeId: null };
}

export function openPlaceStore(file: string, now = () => new Date().toISOString()): PlaceStore {
  // Another program may read it for a moment, such as `service -- status`: without a wait Hobo would not start (B-031).
  const db = new DatabaseSync(file, { timeout: LOCK_WAIT_MS });
  db.exec('PRAGMA journal_mode = WAL');
  const { user_version: version } = db.prepare('PRAGMA user_version').get() as {
    user_version: number;
  };
  for (const [index, sql] of MIGRATIONS.entries()) {
    if (index < version) continue;
    db.exec('BEGIN');
    try {
      db.exec(sql);
      db.exec(`PRAGMA user_version = ${index + 1}`);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      db.close();
      throw error;
    }
  }
  const placeColumns =
    'id, name, description, images, category, tags, notes, private_notes, lat, lng, time_spent, created_at, updated_at';
  const listAllPlaces = db.prepare(`SELECT ${placeColumns} FROM places ORDER BY rowid`);
  const getOnePlace = db.prepare(`SELECT ${placeColumns} FROM places WHERE id = ?`);
  const hasPlace = db.prepare('SELECT 1 FROM places WHERE id = ?');
  const insertPlace = db.prepare(
    `INSERT INTO places (${placeColumns}) VALUES (:id, :name, :description, :images, :category, :tags, :notes, :private_notes, :lat, :lng, :time_spent, :created_at, :updated_at)`,
  );
  const replacePlace = db.prepare(
    `UPDATE places SET name = :name, description = :description, images = :images, category = :category,
     tags = :tags, notes = :notes, private_notes = :private_notes, lat = :lat, lng = :lng, time_spent = :time_spent, updated_at = :updated_at
     WHERE id = :id AND created_at = :created_at`,
  );
  const deleteOnePlace = db.prepare('DELETE FROM places WHERE id = ?');

  const getSetting = db.prepare('SELECT value FROM settings WHERE key = ?');
  const putSetting = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  );

  const tripColumns =
    'id, name, start_date, end_date, from_point, to_point, variants, active_variant, created_at, updated_at';
  const listAllTrips = db.prepare(`SELECT ${tripColumns} FROM trips ORDER BY rowid`);
  const getOneTrip = db.prepare(`SELECT ${tripColumns} FROM trips WHERE id = ?`);
  const insertTrip = db.prepare(
    `INSERT INTO trips (${tripColumns}) VALUES (:id, :name, :start_date, :end_date, :from_point, :to_point, :variants, :active_variant, :created_at, :updated_at)`,
  );
  const replaceTrip = db.prepare(
    `UPDATE trips SET name = :name, start_date = :start_date, end_date = :end_date, from_point = :from_point,
     to_point = :to_point, variants = :variants, active_variant = :active_variant, updated_at = :updated_at
     WHERE id = :id AND created_at = :created_at`,
  );
  const deleteOneTrip = db.prepare('DELETE FROM trips WHERE id = ?');

  const legColumns =
    'provider, profile, from_key, to_key, from_lat, from_lng, to_lat, to_lng, distance_metres, travel_minutes, geometry, updated_at';
  const getOneLeg = db.prepare(
    `SELECT ${legColumns} FROM leg_cache WHERE provider = ? AND profile = ? AND from_key = ? AND to_key = ?`,
  );
  const upsertLeg = db.prepare(
    `INSERT INTO leg_cache (${legColumns})
     VALUES (:provider, :profile, :from_key, :to_key, :from_lat, :from_lng, :to_lat, :to_lng, :distance_metres, :travel_minutes, :geometry, :updated_at)
     ON CONFLICT(provider, profile, from_key, to_key) DO UPDATE SET
       from_lat = excluded.from_lat,
       from_lng = excluded.from_lng,
       to_lat = excluded.to_lat,
       to_lng = excluded.to_lng,
       distance_metres = excluded.distance_metres,
       travel_minutes = excluded.travel_minutes,
       geometry = CASE WHEN excluded.geometry = '[]' THEN leg_cache.geometry ELSE excluded.geometry END,
       updated_at = excluded.updated_at`,
  );

  const shareColumns = 'token, trip_id, created_at, expires_at, revoked_at';
  const toShare = (row: ShareRow): Share => ({
    token: row.token,
    tripId: row.trip_id,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
  });
  const insertShare = db.prepare(`INSERT INTO shares (${shareColumns}) VALUES (?, ?, ?, ?, NULL)`);
  const getOneShare = db.prepare(`SELECT ${shareColumns} FROM shares WHERE token = ?`);
  const listTripShares = db.prepare(
    `SELECT ${shareColumns} FROM shares WHERE trip_id = ? ORDER BY rowid`,
  );
  const markRevoked = db.prepare(
    'UPDATE shares SET revoked_at = ? WHERE token = ? AND revoked_at IS NULL',
  );
  const deleteTripShares = db.prepare('DELETE FROM shares WHERE trip_id = ?');
  const getAnswer = db.prepare(
    'SELECT answer FROM write_requests WHERE tool = ? AND request_id = ?',
  );
  const insertAnswer = db.prepare(
    'INSERT INTO write_requests (tool, request_id, answer, created_at) VALUES (?, ?, ?, ?)',
  );
  const getAttribution = db.prepare(
    'SELECT source, licence, author, url FROM image_attributions WHERE image = ?',
  );
  const insertAttribution = db.prepare(
    `INSERT INTO image_attributions (image, place_id, source, licence, author, url, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const deleteAttribution = db.prepare('DELETE FROM image_attributions WHERE image = ?');
  const getShare = (token: string) => {
    const row = getOneShare.get(token) as ShareRow | undefined;
    return row && toShare(row);
  };

  const get = (id: string) => {
    const row = getOnePlace.get(id) as PlaceRow | undefined;
    return row && toPlace(row);
  };

  /** An endpoint that names a saved place is where that place is now, not where it was (B-007). */
  const followPlace = (ep: TripEndpoint | null): TripEndpoint | null => {
    const place = ep?.placeId ? get(ep.placeId) : undefined;
    return ep && place ? { ...ep, location: place.location } : ep;
  };

  const toTrip = (row: TripRow): Trip => {
    const trip = storedTrip(row);
    return { ...trip, from: followPlace(trip.from), to: followPlace(trip.to) };
  };

  const getSettings = (): HoboSettings => {
    const row = getSetting.get('home') as { value: string } | undefined;
    const home = followPlace(row ? (JSON.parse(row.value) as TripEndpoint | null) : null);
    const place = home?.placeId ? get(home.placeId) : undefined;
    // Home is a choice of place, so it also has the name that place has now (F-003-T05).
    return { home: home && place ? { ...home, name: place.name } : home };
  };

  const getTrip = (id: string) => {
    const row = getOneTrip.get(id) as TripRow | undefined;
    return row && toTrip(row);
  };

  const updateTrip = (id: string, patch: TripPatch): Trip | undefined => {
    const current = getTrip(id);
    if (!current) return undefined;
    const { days, ...rest } = patch;
    const next = { ...current, ...rest };
    const variants = applyTripPatchToVariants(current.variants, current.activeVariantId, {
      startDate: next.startDate,
      endDate: next.endDate,
      startWas: current.startDate,
      datesChanged: 'startDate' in patch || 'endDate' in patch,
      days,
    });
    const trip: Trip = {
      ...next,
      id,
      variants,
      days: activeVariant(variants, current.activeVariantId).days,
      updatedAt: now(),
    };
    replaceTrip.run(toTripParams(trip));
    return getTrip(id);
  };

  const getLeg: LegCache['getLeg'] = (provider, profile, from, to) => {
    const cols = toLegCacheColumns(provider, profile, from, to);
    const row = getOneLeg.get(cols.provider, cols.profile, cols.fromKey, cols.toKey) as
      LegCacheRow | undefined;
    return row && toCachedLeg(row);
  };

  return {
    list: () => (listAllPlaces.all() as unknown as PlaceRow[]).map(toPlace),
    get,
    create(fields) {
      const stamp = now();
      const place: Place = { ...fields, id: randomUUID(), createdAt: stamp, updatedAt: stamp };
      insertPlace.run(toPlaceParams(place));
      return place;
    },
    update(id, patch) {
      const current = get(id);
      if (!current) return undefined;
      const place: Place = { ...current, ...patch, id, updatedAt: now() };
      replacePlace.run(toPlaceParams(place));
      return place;
    },
    reassignTaxonomy(change) {
      db.exec('BEGIN');
      try {
        const changed: Place[] = [];
        for (const row of listAllPlaces.all() as unknown as PlaceRow[]) {
          const current = toPlace(row);
          const patch = reassignPlaceTaxonomy(current, change.kind, change.source, change.target);
          if (!patch) continue;
          const place = { ...current, ...patch, updatedAt: now() };
          replacePlace.run(toPlaceParams(place));
          changed.push(place);
        }
        db.exec('COMMIT');
        return changed;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    remove(id) {
      db.exec('BEGIN');
      try {
        const deleted = get(id) !== undefined;
        if (deleted) {
          const settings = getSettings();
          if (settings.home?.placeId === id) {
            putSetting.run('home', JSON.stringify(stripPlaceFromEndpoint(settings.home, id)));
          }
          const stamp = now();
          for (const row of listAllTrips.all() as unknown as TripRow[]) {
            const trip = toTrip(row);
            const nextFrom = stripPlaceFromEndpoint(trip.from, id);
            const nextTo = stripPlaceFromEndpoint(trip.to, id);
            const stopPresent = trip.variants.some((v) => v.days.some((d) => d.stops.includes(id)));
            if (nextFrom !== trip.from || nextTo !== trip.to || stopPresent) {
              const variants = trip.variants.map((v) => ({
                ...v,
                days: v.days.map((d) => ({ date: d.date, stops: d.stops.filter((s) => s !== id) })),
              }));
              const cleaned: Trip = {
                ...trip,
                from: nextFrom,
                to: nextTo,
                variants,
                days: activeVariant(variants, trip.activeVariantId).days,
                updatedAt: stamp,
              };
              replaceTrip.run(toTripParams(cleaned));
            }
          }
          // Last: until here an endpoint reads its location from the place.
          deleteOnePlace.run(id);
        }
        db.exec('COMMIT');
        return deleted;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    getSettings,
    updateSettings(patch) {
      if ('home' in patch) {
        putSetting.run('home', JSON.stringify(patch.home ?? null));
      }
      return getSettings();
    },
    listTrips: () => (listAllTrips.all() as unknown as TripRow[]).map(toTrip),
    getTrip,
    createTrip(fields) {
      const stamp = now();
      const first = firstVariant(randomUUID(), fields.days);
      const trip: Trip = {
        ...fields,
        id: randomUUID(),
        variants: [first],
        activeVariantId: first.id,
        createdAt: stamp,
        updatedAt: stamp,
      };
      insertTrip.run(toTripParams(trip));
      return getTrip(trip.id)!;
    },
    updateTrip,
    setTripVariants(id, variants, activeVariantId) {
      const current = getTrip(id);
      if (!current) return undefined;
      const active = activeVariant(variants, activeVariantId);
      const trip: Trip = {
        ...current,
        variants,
        activeVariantId: active.id,
        days: active.days,
        updatedAt: now(),
      };
      replaceTrip.run(toTripParams(trip));
      return trip;
    },
    removeTrip(id) {
      const deleted = deleteOneTrip.run(id).changes > 0;
      // A deleted trip's links stop working; the share rows go with it.
      if (deleted) deleteTripShares.run(id);
      return deleted;
    },
    createShare(tripId, expiresAt) {
      if (!getOneTrip.get(tripId)) return undefined;
      const token = randomBytes(32).toString('base64url');
      insertShare.run(token, tripId, now(), expiresAt);
      return getShare(token)!;
    },
    listShares: (tripId) => (listTripShares.all(tripId) as unknown as ShareRow[]).map(toShare),
    getShare,
    revokeShare(token) {
      markRevoked.run(now(), token);
      return getShare(token) !== undefined;
    },
    unknownPlaceIds: (ids) => ids.filter((id) => !hasPlace.get(id)),
    requestAnswer(tool, requestId) {
      const row = getAnswer.get(tool, requestId) as { answer: string } | undefined;
      return row && (JSON.parse(row.answer) as unknown);
    },
    addAttributedImage(placeId, image, attribution, request) {
      db.exec('BEGIN');
      try {
        const current = get(placeId);
        if (!current) {
          db.exec('ROLLBACK');
          return undefined;
        }
        const stamp = now();
        const place: Place = { ...current, images: [...current.images, image], updatedAt: stamp };
        replacePlace.run(toPlaceParams(place));
        const { source, licence, author, url } = attribution;
        insertAttribution.run(image, placeId, source, licence, author, url, stamp);
        insertAnswer.run(request.tool, request.requestId, JSON.stringify(request.answer), stamp);
        db.exec('COMMIT');
        return place;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    addStopToTrip(tripId, day, place, request) {
      db.exec('BEGIN');
      try {
        const trip = getTrip(tripId);
        const saved = 'placeId' in place ? get(place.placeId) : undefined;
        if (!trip || ('placeId' in place && !saved)) {
          db.exec('ROLLBACK');
          return undefined;
        }
        const stamp = now();
        let placeId = saved?.id;
        if (!placeId) {
          const fields = (place as { fields: PlaceFields }).fields;
          placeId = randomUUID();
          insertPlace.run(
            toPlaceParams({ ...fields, id: placeId, createdAt: stamp, updatedAt: stamp }),
          );
        }
        const days = trip.days.map((d) =>
          d.date === day ? { ...d, stops: [...d.stops, placeId] } : d,
        );
        const updated = updateTrip(tripId, { days })!;
        const answer: AddedStop = {
          tripId,
          placeId,
          placeCreated: !saved,
          day,
          position: updated.days.find((d) => d.date === day)!.stops.length,
        };
        insertAnswer.run(request.tool, request.requestId, JSON.stringify(answer), stamp);
        db.exec('COMMIT');
        return answer;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    imageAttribution(image) {
      const row = getAttribution.get(image) as ImageAttribution | undefined;
      return row && { source: row.source, licence: row.licence, author: row.author, url: row.url };
    },
    removeImageAttributions(images) {
      for (const image of images) deleteAttribution.run(image);
    },
    getLeg,
    putLeg(entry) {
      const cols = toLegCacheColumns(entry.provider, entry.profile, entry.from, entry.to);
      const stamp = now();
      const geometry = entry.geometry ? [...entry.geometry] : [];
      upsertLeg.run({
        provider: cols.provider,
        profile: cols.profile,
        from_key: cols.fromKey,
        to_key: cols.toKey,
        from_lat: entry.from.lat,
        from_lng: entry.from.lng,
        to_lat: entry.to.lat,
        to_lng: entry.to.lng,
        distance_metres: nonNegativeWhole(entry.distanceMetres, 'distanceMetres'),
        travel_minutes: nonNegativeWhole(entry.travelMinutes, 'travelMinutes'),
        geometry: JSON.stringify(geometry),
        updated_at: stamp,
      });
      return getLeg(cols.provider, cols.profile, entry.from, entry.to)!;
    },
    close: () => db.close(),
  };
}
