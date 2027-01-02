import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join, resolve, sep } from 'node:path';
import {
  PLACE_LIMITS,
  SAFE_IMAGE_NAME,
  validateNewPlace,
  validatePlacePatch,
  type ImageAttribution,
} from '../src/app/core/place.ts';
import { validateTaxonomyChange } from '../src/app/core/place-taxonomy.ts';
import {
  duplicateVariant,
  removeVariant,
  renameVariant,
  TRIP_LIMITS,
  tripPlaceIds,
  validateNewTrip,
  validateSettingsPatch,
  validateTripPatch,
  validateVariantName,
  type TripVariant,
} from '../src/app/core/trip.ts';
import {
  DEFAULT_LEG_CACHE_MAX_AGE_DAYS,
  parseGeocodeSearchParams,
  validateMatrixRequest,
  validateRouteRequest,
  type MapProvider,
} from '../src/app/maps/map-provider.ts';
import { createHealthTracker, readAppVersion } from './app-health.ts';
import type { ServerConfig } from './config.ts';
import { lockData } from './data-lock.ts';
import { unlinkIfUnreferenced } from './image-cleanup.ts';
import { MAX_IMAGE_BYTES, mimeForImageName, sanitizeImage } from './images.ts';
import { createServerMapProvider, MapProviderError } from './map-adapter.ts';
import { answerMcpRequest } from './mcp-answer.ts';
import { isMcpWriteCall, type McpWriteOptions } from './mcp.ts';
import { createNominatimSearch } from './nominatim-geocoder.ts';
import { createOpenRouteServiceProvider, DEFAULT_ORS_TIMEOUT_MS } from './ors-provider.ts';
import { nightlyCopy, type CopyConfig, type CopyStatus } from './nightly-copy.ts';
import { createOsrmProvider, DEFAULT_OSRM_TIMEOUT_MS } from './osrm-provider.ts';
import { pageFile } from './page.ts';
import { shareHandler } from './share.ts';
import { openPlaceStore, type PlaceStore } from './store.ts';

const MAX_BODY = 1_000_000;
// hobo_set_place_image may carry a 5 MB image as base64 (F-018-T03): a larger body on /mcp only.
const MAX_MCP_BODY = 7_000_000;
// The service answers only to local host names, so a web page cannot reach it through DNS rebinding.
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

class HttpError extends Error {
  readonly status: number;
  readonly errors: string[];
  readonly code?: string;
  constructor(status: number, errors: string[], code?: string) {
    super(errors.join('; '));
    this.status = status;
    this.errors = errors;
    this.code = code;
  }
}

function send(
  res: ServerResponse,
  status: number,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  if (body === undefined) {
    res.writeHead(status, headers).end();
    return;
  }
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(body));
}

// A JSON content type forces a browser to preflight a cross-site request, which this service never allows.
async function readJson(req: IncomingMessage, maxBody = MAX_BODY): Promise<unknown> {
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? ''))
    throw new HttpError(415, ['send JSON with content-type application/json']);
  const chunks: Buffer[] = [];
  let size = 0;
  // An oversized body is read to its end but not kept, so the client gets the 413 instead of a broken pipe.
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size <= maxBody) chunks.push(chunk);
  }
  if (size > maxBody) throw new HttpError(413, [`the body is larger than ${maxBody} bytes`]);
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, ['the body is not valid JSON']);
  }
}

// Only non-CORS-safelisted binary content types are accepted, forcing a CORS preflight on cross-site pages.
async function readBinaryImage(req: IncomingMessage): Promise<Buffer> {
  const ct = (req.headers['content-type'] ?? '').split(';')[0]!.trim().toLowerCase();
  if (
    ct !== 'image/jpeg' &&
    ct !== 'image/png' &&
    ct !== 'image/webp' &&
    ct !== 'application/octet-stream'
  ) {
    throw new HttpError(415, [
      'send binary image bytes with content-type image/jpeg, image/png, image/webp or application/octet-stream',
    ]);
  }
  // A body announced over the limit gets its 413 before any of it is read or kept; the rest is
  // discarded as it arrives, so the client reads the answer instead of a broken pipe.
  const declared = Number(req.headers['content-length']);
  if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) {
    req.resume();
    throw new HttpError(413, [`image is larger than ${MAX_IMAGE_BYTES} bytes`]);
  }
  // A body without a length (chunked) is read to its end, but nothing past the limit is kept.
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size <= MAX_IMAGE_BYTES) chunks.push(chunk);
  }
  if (size > MAX_IMAGE_BYTES) {
    throw new HttpError(413, [`image is larger than ${MAX_IMAGE_BYTES} bytes`]);
  }
  return Buffer.concat(chunks);
}

function decodeSegment(raw: string | undefined, missingLabel: string): string | undefined {
  if (!raw) return undefined;
  try {
    return decodeURIComponent(raw);
  } catch {
    throw new HttpError(404, [missingLabel]);
  }
}

function resolveImageFile(imagesDir: string, name: string): string {
  if (!SAFE_IMAGE_NAME.test(name)) throw new HttpError(404, ['no such image']);
  const root = resolve(imagesDir);
  const full = resolve(root, name);
  if (!full.startsWith(root + sep)) throw new HttpError(404, ['no such image']);
  return full;
}

/** A write may name the version it read, `If-Match: "<updatedAt>"`: what changed since is left as it is (B-020). */
function assertUnchanged(req: IncomingMessage, what: 'trip' | 'place', updatedAt: string) {
  const read = req.headers['if-match'];
  if (read !== undefined && read !== `"${updatedAt}"`)
    throw new HttpError(412, [`this ${what} was changed after it was read: read it again`]);
}

function assertPlacesExist(store: PlaceStore, ids: readonly string[]) {
  const missing = store.unknownPlaceIds(ids);
  if (missing.length) {
    throw new HttpError(
      400,
      missing.map((id) => `unknown place id ${id}`),
    );
  }
}

function isRealMcpUse(message: unknown, reply: unknown): boolean {
  if (typeof message !== 'object' || message === null || Array.isArray(message)) return false;
  if ((message as { method?: unknown }).method === 'ping') return false;
  return typeof reply === 'object' && reply !== null && 'result' in reply;
}

export interface PlacesHandlerOptions {
  version?: string;
  address?: () => string;
  now?: () => Date;
  fetchImage?: McpWriteOptions['fetchImage'];
  /** How the copy outside this Mac stands (F-019-T04); unset on a server that makes none. */
  backup?: () => Promise<CopyStatus>;
}

/** The local API: /api/places (with /:id/images), /api/settings, /api/trips (with /:id/variants) and /api/maps; /app/health and /app/ping; and the built app from `pageDir`, when set (F-037). */
export function placesHandler(
  store: PlaceStore,
  imagesDir?: string,
  maps?: MapProvider,
  pageDir?: string,
  sharePort: () => number | null = () => null,
  options: PlacesHandlerOptions = {},
) {
  const health = createHealthTracker(
    options.version ?? readAppVersion(join(import.meta.dirname, '..')),
    options.now,
  );

  return async (req: IncomingMessage, res: ServerResponse) => {
    let releaseBusy: (() => void) | undefined;
    try {
      const host = (req.headers.host ?? '').replace(/:\d+$/, '').toLowerCase();
      if (!LOCAL_HOSTS.has(host))
        throw new HttpError(421, ['this service answers only on localhost']);
      const url = new URL(req.url ?? '/', 'http://localhost');
      const path = url.pathname;

      if (/^\/app\/health\/?$/.test(path)) {
        if (req.method !== 'GET') throw new HttpError(405, ['use GET']);
        return send(res, 200, health.snapshot(), { 'cache-control': 'no-store' });
      }

      if (/^\/app\/ping\/?$/.test(path)) {
        if (req.method !== 'POST') throw new HttpError(405, ['use POST']);
        const expectedOrigin = options.address?.();
        const origin = req.headers.origin;
        const site = req.headers['sec-fetch-site'];
        if (
          !expectedOrigin ||
          origin !== expectedOrigin ||
          (site !== undefined && site !== 'same-origin')
        ) {
          throw new HttpError(403, ['use ping comes only from the Hobo page']);
        }
        health.markUsed();
        return send(res, 204, undefined, { 'cache-control': 'no-store' });
      }

      if (/^\/mcp\/?$/.test(path)) {
        if (req.method !== 'POST') throw new HttpError(405, ['use POST']);
        const { origin, 'sec-fetch-site': site } = req.headers;
        if (
          (origin !== undefined && origin !== options.address?.()) ||
          (site !== undefined && site !== 'same-origin' && site !== 'none')
        ) {
          throw new HttpError(403, ['MCP requests cannot come from another site']);
        }
        // readJson requires application/json, which a cross-site page cannot add without CORS permission.
        const message = await readJson(req, MAX_MCP_BODY);
        const mcpOptions = { imagesDir, fetchImage: options.fetchImage };
        const runMcp = () => answerMcpRequest(message, req.headers, store, maps, mcpOptions);
        const { status, reply } = isMcpWriteCall(message)
          ? await health.trackBusy(runMcp)
          : await runMcp();
        if (isRealMcpUse(message, reply)) health.markUsed();
        return send(res, status, reply);
      }

      if (
        path.startsWith('/api/') &&
        !path.startsWith('/api/maps/') &&
        (req.method === 'POST' || req.method === 'PATCH' || req.method === 'DELETE')
      ) {
        releaseBusy = health.beginBusy();
      }

      if (/^\/api\/places\/taxonomy\/?$/.test(path)) {
        if (req.method !== 'POST') throw new HttpError(405, ['use POST']);
        const checked = validateTaxonomyChange(await readJson(req));
        if (!checked.ok) throw new HttpError(400, checked.errors);
        const valueErrors = [
          checked.value.source,
          ...(checked.value.target ? [checked.value.target] : []),
        ].flatMap((value) => {
          const checkedValue =
            checked.value.kind === 'category'
              ? validatePlacePatch({ category: value })
              : validatePlacePatch({ tags: [value] });
          return checkedValue.ok ? [] : checkedValue.errors;
        });
        if (valueErrors.length) throw new HttpError(400, valueErrors);
        return send(res, 200, store.reassignTaxonomy(checked.value));
      }

      if (/^\/api\/share-page\/?$/.test(path)) {
        if (req.method !== 'GET') throw new HttpError(405, ['use GET']);
        return send(res, 200, { port: sharePort() });
      }

      if (maps && path.startsWith('/api/maps/')) {
        // A GET needs no preflight, so a cross-site page could spend the provider quota.
        const site = req.headers['sec-fetch-site'];
        if (site !== undefined && site !== 'same-origin' && site !== 'none')
          throw new HttpError(403, ['map requests come only from the Hobo app']);
        if (/^\/api\/maps\/route\/?$/.test(path)) {
          if (req.method !== 'POST') throw new HttpError(405, ['use POST']);
          const checked = validateRouteRequest(await readJson(req));
          if (!checked.ok) throw new HttpError(400, checked.errors, 'bad_request');
          return send(res, 200, await maps.route(checked.value));
        }
        if (/^\/api\/maps\/matrix\/?$/.test(path)) {
          if (req.method !== 'POST') throw new HttpError(405, ['use POST']);
          const checked = validateMatrixRequest(await readJson(req));
          if (!checked.ok) throw new HttpError(400, checked.errors, 'bad_request');
          return send(res, 200, await maps.matrix(checked.value));
        }
        if (/^\/api\/maps\/geocode\/?$/.test(path)) {
          if (req.method !== 'GET') throw new HttpError(405, ['use GET']);
          const checked = parseGeocodeSearchParams(url.searchParams);
          if (!checked.ok) throw new HttpError(400, checked.errors, 'bad_request');
          return send(res, 200, await maps.geocode(checked.value));
        }
        if (/^\/api\/maps\/autocomplete\/?$/.test(path)) {
          if (req.method !== 'GET') throw new HttpError(405, ['use GET']);
          const checked = parseGeocodeSearchParams(url.searchParams);
          if (!checked.ok) throw new HttpError(400, checked.errors, 'bad_request');
          return send(res, 200, await maps.autocomplete(checked.value));
        }
        throw new HttpError(404, ['no such path']);
      }

      // The credits of a place's images, by file name, for the gallery (F-018-T04).
      const creditsMatch = /^\/api\/places\/([^/]+)\/attributions\/?$/.exec(path);
      if (creditsMatch) {
        if (req.method !== 'GET') throw new HttpError(405, ['use GET']);
        const place = store.get(decodeSegment(creditsMatch[1], 'no such place')!);
        if (!place) throw new HttpError(404, ['no such place']);
        const credits: Record<string, ImageAttribution> = {};
        for (const image of place.images) {
          const attribution = store.imageAttribution(image);
          if (attribution) credits[image] = attribution;
        }
        return send(res, 200, credits);
      }

      const imageMatch = /^\/api\/places\/([^/]+)\/images(?:\/([^/]+))?\/?$/.exec(path);
      if (imageMatch && imagesDir) {
        const id = decodeSegment(imageMatch[1], 'no such place')!;
        const imageName = decodeSegment(imageMatch[2], 'no such image');
        const place = store.get(id);
        if (!place) throw new HttpError(404, ['no such place']);

        if (!imageName) {
          if (req.method !== 'POST') throw new HttpError(405, ['use POST']);
          if (place.images.length >= PLACE_LIMITS.images) {
            throw new HttpError(400, [`more than ${PLACE_LIMITS.images} images`]);
          }
          const raw = await readBinaryImage(req);
          const sanitized = sanitizeImage(raw);
          if (!sanitized.ok) throw new HttpError(sanitized.status, [sanitized.error]);

          // Read the place again after the body: another upload may have added an image meanwhile (B-003).
          const current = store.get(id);
          if (!current) throw new HttpError(404, ['no such place']);
          if (current.images.length >= PLACE_LIMITS.images) {
            throw new HttpError(400, [`more than ${PLACE_LIMITS.images} images`]);
          }
          mkdirSync(imagesDir, { recursive: true });
          const storedName = `${randomUUID()}.${sanitized.ext}`;
          writeFileSync(resolveImageFile(imagesDir, storedName), sanitized.data);
          const updated = store.update(id, { images: [...current.images, storedName] });
          if (!updated) throw new HttpError(404, ['no such place']);
          return send(res, 201, updated, {
            location: `/api/places/${encodeURIComponent(id)}/images/${encodeURIComponent(storedName)}`,
          });
        }

        if (!place.images.includes(imageName)) throw new HttpError(404, ['no such image']);
        const filePath = resolveImageFile(imagesDir, imageName);

        if (req.method === 'GET') {
          const mime = mimeForImageName(imageName);
          if (!mime || !existsSync(filePath)) throw new HttpError(404, ['no such image']);
          const bytes = readFileSync(filePath);
          res.writeHead(200, {
            'content-type': mime,
            'content-length': String(bytes.length),
            'x-content-type-options': 'nosniff',
            'content-security-policy': "default-src 'none'",
            'cache-control': 'private, max-age=31536000, immutable',
          });
          res.end(bytes);
          return;
        }

        if (req.method === 'DELETE') {
          store.update(id, { images: place.images.filter((n) => n !== imageName) });
          unlinkIfUnreferenced(store, imagesDir, [imageName]);
          return send(res, 204);
        }

        throw new HttpError(405, ['use GET or DELETE']);
      }

      const placesMatch = /^\/api\/places(?:\/([^/]+))?\/?$/.exec(path);
      if (placesMatch) {
        const id = decodeSegment(placesMatch[1], 'no such place');
        if (!id) {
          if (req.method === 'GET') return send(res, 200, store.list());
          if (req.method !== 'POST') throw new HttpError(405, ['use GET or POST']);
          const checked = validateNewPlace(await readJson(req));
          if (!checked.ok) throw new HttpError(400, checked.errors);
          const place = store.create(checked.value);
          return send(res, 201, place, { location: `/api/places/${encodeURIComponent(place.id)}` });
        }
        if (req.method === 'GET') {
          const place = store.get(id);
          if (!place) throw new HttpError(404, ['no such place']);
          return send(res, 200, place);
        }
        if (req.method === 'PATCH') {
          const checked = validatePlacePatch(await readJson(req));
          if (!checked.ok) throw new HttpError(400, checked.errors);
          const current = store.get(id);
          if (!current) throw new HttpError(404, ['no such place']);
          assertUnchanged(req, 'place', current.updatedAt);
          const images = checked.value.images;
          if (images) {
            const own = new Set(current.images);
            if (images.some((name) => !own.has(name)))
              throw new HttpError(400, [
                'images can only reorder or remove the place’s own images',
              ]);
          }
          const place = store.update(id, checked.value);
          if (!place) throw new HttpError(404, ['no such place']);
          if (images) {
            unlinkIfUnreferenced(
              store,
              imagesDir,
              current.images.filter((name) => !images.includes(name)),
            );
          }
          return send(res, 200, place);
        }
        if (req.method === 'DELETE') {
          const existing = store.get(id);
          if (!existing) throw new HttpError(404, ['no such place']);
          const trips = store.listTrips().filter((trip) => tripPlaceIds(trip).includes(id));
          if (trips.length) {
            const names = trips.map((trip) => trip.name).join(', ');
            const noun = trips.length === 1 ? 'trip' : 'trips';
            throw new HttpError(409, [
              `Cannot delete ${existing.name} because it is used in ${noun}: ${names}.`,
            ]);
          }
          if (!store.remove(id)) throw new HttpError(404, ['no such place']);
          unlinkIfUnreferenced(store, imagesDir, existing.images);
          return send(res, 204);
        }
        throw new HttpError(405, ['use GET, PATCH or DELETE']);
      }

      if (/^\/api\/settings\/?$/.test(path)) {
        if (req.method === 'GET') return send(res, 200, store.getSettings());
        if (req.method === 'PATCH') {
          const checked = validateSettingsPatch(await readJson(req));
          if (!checked.ok) throw new HttpError(400, checked.errors);
          if (checked.value.home?.placeId) {
            assertPlacesExist(store, [checked.value.home.placeId]);
          }
          return send(res, 200, store.updateSettings(checked.value));
        }
        throw new HttpError(405, ['use GET or PATCH']);
      }

      const tripsMatch = /^\/api\/trips(?:\/([^/]+))?\/?$/.exec(path);
      if (tripsMatch) {
        const id = decodeSegment(tripsMatch[1], 'no such trip');
        if (!id) {
          if (req.method === 'GET') return send(res, 200, store.listTrips());
          if (req.method !== 'POST') throw new HttpError(405, ['use GET or POST']);
          const checked = validateNewTrip(await readJson(req), store.getSettings().home);
          if (!checked.ok) throw new HttpError(400, checked.errors);
          assertPlacesExist(store, tripPlaceIds(checked.value));
          const trip = store.createTrip(checked.value);
          return send(res, 201, trip, { location: `/api/trips/${encodeURIComponent(trip.id)}` });
        }
        if (req.method === 'GET') {
          const trip = store.getTrip(id);
          if (!trip) throw new HttpError(404, ['no such trip']);
          return send(res, 200, trip);
        }
        if (req.method === 'PATCH') {
          const body = await readJson(req);
          const current = store.getTrip(id);
          if (!current) throw new HttpError(404, ['no such trip']);
          assertUnchanged(req, 'trip', current.updatedAt);
          const checked = validateTripPatch(body, current);
          if (!checked.ok) throw new HttpError(400, checked.errors);
          const merged = { ...current, ...checked.value };
          assertPlacesExist(store, tripPlaceIds(merged));
          const updated = store.updateTrip(id, checked.value);
          if (!updated) throw new HttpError(404, ['no such trip']);
          return send(res, 200, updated);
        }
        if (req.method === 'DELETE') {
          if (!store.removeTrip(id)) throw new HttpError(404, ['no such trip']);
          return send(res, 204);
        }
        throw new HttpError(405, ['use GET, PATCH or DELETE']);
      }

      const sharesMatch = /^\/api\/trips\/([^/]+)\/shares(?:\/([^/]+))?\/?$/.exec(path);
      if (sharesMatch) {
        const tripId = decodeSegment(sharesMatch[1], 'no such trip')!;
        const token = decodeSegment(sharesMatch[2], 'no such share');
        if (!store.getTrip(tripId)) throw new HttpError(404, ['no such trip']);
        if (!token) {
          if (req.method === 'GET') return send(res, 200, store.listShares(tripId));
          if (req.method !== 'POST') throw new HttpError(405, ['use GET or POST']);
          // Body: { expiresAt?: <future ISO 8601 time, or null for no expiry> }
          const body = await readJson(req);
          if (typeof body !== 'object' || body === null || Array.isArray(body))
            throw new HttpError(400, ['a share request must be an object']);
          const raw = body as Record<string, unknown>;
          const extra = Object.keys(raw).filter((k) => k !== 'expiresAt');
          if (extra.length)
            throw new HttpError(
              400,
              extra.map((k) => `unknown field ${k}`),
            );
          let expiresAt: string | null = null;
          if (raw['expiresAt'] !== undefined && raw['expiresAt'] !== null) {
            const time =
              typeof raw['expiresAt'] === 'string' ? new Date(raw['expiresAt']) : undefined;
            if (!time || Number.isNaN(time.getTime()) || time.getTime() <= Date.now())
              throw new HttpError(400, ['expiresAt must be a future date and time, or null']);
            expiresAt = time.toISOString();
          }
          const share = store.createShare(tripId, expiresAt);
          if (!share) throw new HttpError(404, ['no such trip']);
          return send(res, 201, share);
        }
        if (req.method !== 'DELETE') throw new HttpError(405, ['use DELETE']);
        const share = store.getShare(token);
        if (!share || share.tripId !== tripId) throw new HttpError(404, ['no such share']);
        store.revokeShare(token);
        return send(res, 204);
      }

      const variantsMatch = /^\/api\/trips\/([^/]+)\/variants(?:\/([^/]+))?\/?$/.exec(path);
      if (variantsMatch) {
        const tripId = decodeSegment(variantsMatch[1], 'no such trip')!;
        const variantId = decodeSegment(variantsMatch[2], 'no such variant');
        // The body is read before the trip: from here on everything is synchronous, so a request that arrives
        // meanwhile cannot be overwritten by this one's older copy of the variants.
        const body =
          req.method === 'POST' || req.method === 'PATCH' ? await readJson(req) : undefined;
        const trip = store.getTrip(tripId);
        if (!trip) throw new HttpError(404, ['no such trip']);
        assertUnchanged(req, 'trip', trip.updatedAt);
        const saved = (variants: TripVariant[] | null, activeId: string, failure: string) => {
          if (!variants) throw new HttpError(409, [failure]);
          const updated = store.setTripVariants(tripId, variants, activeId);
          if (!updated) throw new HttpError(404, ['no such trip']);
          return updated;
        };
        const knownVariant = (id: string) => {
          if (!trip.variants.some((v) => v.id === id))
            throw new HttpError(404, ['no such variant']);
        };

        if (!variantId) {
          if (req.method !== 'POST') throw new HttpError(405, ['use POST']);
          // Body: { from: <variant id to copy>, name?: <name of the copy> }
          if (typeof body !== 'object' || body === null || Array.isArray(body))
            throw new HttpError(400, ['a variant request must be an object']);
          const raw = body as Record<string, unknown>;
          const extra = Object.keys(raw).filter((k) => k !== 'from' && k !== 'name');
          if (extra.length)
            throw new HttpError(
              400,
              extra.map((k) => `unknown field ${k}`),
            );
          if (typeof raw['from'] !== 'string')
            throw new HttpError(400, ['from must be the id of the variant to duplicate']);
          knownVariant(raw['from']);
          let name: string | undefined;
          if (raw['name'] !== undefined) {
            const checked = validateVariantName(raw['name']);
            if (!checked.ok) throw new HttpError(400, checked.errors);
            name = checked.value;
          }
          const newId = randomUUID();
          const variants = duplicateVariant(trip.variants, raw['from'], newId, name);
          const updated = saved(
            variants,
            trip.activeVariantId,
            `a trip holds at most ${TRIP_LIMITS.variants} variants`,
          );
          return send(res, 201, updated, {
            location: `/api/trips/${encodeURIComponent(tripId)}/variants/${encodeURIComponent(newId)}`,
          });
        }

        knownVariant(variantId);
        if (req.method === 'PATCH') {
          // Body: { name?: <new name>, active?: true }
          if (typeof body !== 'object' || body === null || Array.isArray(body))
            throw new HttpError(400, ['a variant update must be an object']);
          const raw = body as Record<string, unknown>;
          const errors = Object.keys(raw)
            .filter((k) => k !== 'name' && k !== 'active')
            .map((k) => `unknown field ${k}`);
          let name: string | undefined;
          if ('name' in raw) {
            const checked = validateVariantName(raw['name']);
            if (!checked.ok) errors.push(...checked.errors);
            else name = checked.value;
          }
          if ('active' in raw && raw['active'] !== true)
            errors.push('active can only be set to true');
          if (!('name' in raw) && !('active' in raw))
            errors.push('a variant update needs name or active');
          if (errors.length) throw new HttpError(400, errors);
          const variants =
            name === undefined ? trip.variants : renameVariant(trip.variants, variantId, name);
          return send(
            res,
            200,
            saved(
              variants,
              raw['active'] === true ? variantId : trip.activeVariantId,
              'no such variant',
            ),
          );
        }
        if (req.method === 'DELETE') {
          const removed = removeVariant(trip.variants, trip.activeVariantId, variantId);
          if (!removed) throw new HttpError(409, ['a trip keeps at least one variant']);
          return send(
            res,
            200,
            saved(removed.variants, removed.activeVariantId, 'no such variant'),
          );
        }
        throw new HttpError(405, ['use PATCH or DELETE']);
      }

      // How the copy outside this Mac stands; null on a server that makes none.
      if (/^\/api\/backup\/?$/.test(path)) {
        if (req.method !== 'GET') throw new HttpError(405, ['use GET']);
        return send(res, 200, options.backup ? await options.backup() : null);
      }

      if (pageDir && !/^\/(api|app)(\/|$)/.test(path)) {
        if (req.method !== 'GET') throw new HttpError(405, ['use GET']);
        const file = pageFile(pageDir, path);
        if (file) {
          res.writeHead(200, file.headers).end(file.body);
          return;
        }
      }

      throw new HttpError(404, ['no such path']);
    } catch (error) {
      if (error instanceof MapProviderError) {
        return send(res, error.status, { code: error.code, errors: [error.userMessage] });
      }
      if (error instanceof HttpError) {
        return send(
          res,
          error.status,
          error.code ? { code: error.code, errors: error.errors } : { errors: error.errors },
        );
      }
      console.error(error);
      return send(res, 500, { errors: ['internal error'] });
    } finally {
      releaseBusy?.();
    }
  };
}

export interface RunningServer {
  url: string;
  /** The read-only share listener; undefined without `sharePort`, and while another program has that port. */
  readonly shareUrl?: string;
  close(): Promise<void>;
}

export type StartServerConfig = Pick<ServerConfig, 'host' | 'port' | 'dataDir'> &
  Partial<Omit<ServerConfig, 'host' | 'port' | 'dataDir'>> & {
    fetchImpl?: typeof fetch;
    /** The built app's folder, served beside the API (F-037); unset: `ng serve` serves the page. */
    pageDir?: string;
    /** The nightly encrypted copy (F-019-T04), made only by the installed service. */
    copy?: CopyConfig;
    /** How often a share port that was taken is tried again. */
    shareRetryMs?: number;
    now?: () => Date;
    fetchImage?: McpWriteOptions['fetchImage'];
  };

/** Opens the store in the data folder (created if missing) and listens. */
export async function startServer(config: StartServerConfig): Promise<RunningServer> {
  mkdirSync(config.dataDir, { recursive: true });
  const lock = lockData(config.dataDir);
  const store = openPlaceStore(join(config.dataDir, 'hobo.sqlite'));
  const resolvedConfig: ServerConfig = {
    host: config.host,
    port: config.port,
    dataDir: config.dataDir,
    mapProvider: config.mapProvider ?? 'openrouteservice',
    openRouteServiceApiKey: config.openRouteServiceApiKey ?? null,
    openRouteServiceBaseUrl: config.openRouteServiceBaseUrl ?? 'https://api.heigit.org',
    openRouteServiceTimeoutMs: config.openRouteServiceTimeoutMs ?? DEFAULT_ORS_TIMEOUT_MS,
    osrmBaseUrl: config.osrmBaseUrl ?? null,
    osrmTimeoutMs: config.osrmTimeoutMs ?? DEFAULT_OSRM_TIMEOUT_MS,
    nominatimBaseUrl: config.nominatimBaseUrl ?? null,
    legCacheMaxAgeDays: config.legCacheMaxAgeDays ?? DEFAULT_LEG_CACHE_MAX_AGE_DAYS,
    sharePort: config.sharePort ?? null,
    backupPublicKey: config.backupPublicKey ?? null,
  };
  // A configured Nominatim answers place search for whichever routing provider runs.
  const withSearch = (provider: MapProvider, cfg: ServerConfig): MapProvider =>
    cfg.nominatimBaseUrl
      ? {
          ...provider,
          ...createNominatimSearch({ baseUrl: cfg.nominatimBaseUrl, fetchImpl: config.fetchImpl }),
        }
      : provider;
  const mapProvider = createServerMapProvider(resolvedConfig, store, {
    openrouteservice: (cfg) =>
      withSearch(
        createOpenRouteServiceProvider({
          apiKey: cfg.openRouteServiceApiKey,
          baseUrl: cfg.openRouteServiceBaseUrl,
          fetchImpl: config.fetchImpl,
          timeoutMs: cfg.openRouteServiceTimeoutMs,
        }),
        cfg,
      ),
    osrm: (cfg) =>
      withSearch(
        createOsrmProvider({
          baseUrl: cfg.osrmBaseUrl,
          fetchImpl: config.fetchImpl,
          timeoutMs: cfg.osrmTimeoutMs,
        }),
        cfg,
      ),
  });
  const imagesDir = join(config.dataDir, 'images');
  const version = readAppVersion(join(import.meta.dirname, '..'));
  let appAddress = '';
  let shareServer: Server | undefined;
  const portOf = (s: Server) => (s.address() as AddressInfo).port;
  const copy = config.copy && nightlyCopy(config.copy);
  const server = createServer(
    placesHandler(
      store,
      imagesDir,
      mapProvider,
      config.pageDir,
      () => (shareServer ? portOf(shareServer) : null),
      {
        version,
        address: () => appAddress,
        now: config.now,
        fetchImage: config.fetchImage,
        backup: copy?.status,
      },
    ),
  );
  const listen = (s: Server, port: number, host: string) =>
    new Promise<void>((resolve, reject) => {
      s.once('error', reject);
      s.listen(port, host, resolve);
    });
  const closeOne = (s: Server) =>
    new Promise<void>((resolve, reject) => {
      s.closeAllConnections();
      s.close((error) => (error ? reject(error) : resolve()));
    });

  // The share page has its own listener, so Funnel can expose it (and only it) without the editing API.
  // Without its port Hobo runs all the same, and tries again until the port is free (F-008-T14).
  let closing = false;
  let retry: NodeJS.Timeout | undefined;
  let opening: Promise<void> | undefined;
  const openShare = async (port: number, again = false): Promise<void> => {
    const candidate = createServer(shareHandler(store, imagesDir));
    try {
      // Always loopback: Funnel forwards to 127.0.0.1, and nothing else should reach the share page directly.
      await listen(candidate, port, '127.0.0.1');
      shareServer = candidate;
      if (again) console.log(`The share page is open now, on port ${port}.`);
    } catch (error) {
      if (!again)
        console.error(
          `Hobo runs without its share page: ${(error as Error).message}. It tries again until the port is free.`,
        );
      if (closing) return;
      retry = setTimeout(() => {
        opening = openShare(port, true);
      }, config.shareRetryMs ?? 30_000);
      retry.unref();
    }
  };

  await listen(server, config.port, config.host);
  const host = config.host.includes(':') ? `[${config.host}]` : config.host;
  appAddress = `http://${host}:${portOf(server)}`;
  if (resolvedConfig.sharePort !== null) {
    opening = openShare(resolvedConfig.sharePort);
    await opening;
  }
  const stopCopies = copy?.start();
  return {
    url: appAddress,
    get shareUrl() {
      return shareServer ? `http://127.0.0.1:${portOf(shareServer)}` : undefined;
    },
    close: async () => {
      closing = true;
      stopCopies?.();
      clearTimeout(retry);
      await opening;
      try {
        await Promise.all([closeOne(server), ...(shareServer ? [closeOne(shareServer)] : [])]);
      } finally {
        store.close();
        lock.close();
      }
    },
  };
}
