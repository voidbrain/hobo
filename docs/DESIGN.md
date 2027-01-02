# Hobo design

How Hobo is built: the domain model, the map provider adapter and the local service.

## Shape

```
browser (Angular app) ──/api──▶ server/ (Node 24, node:sqlite) ──▶ server/data/hobo.sqlite
                                    ▲
         src/app/core/*, src/app/maps/map-provider.ts (shared models, validation and leg-cache keys)
```

- The app reaches data and map operations only through the local service (`src/app/data/places-api.ts`, `src/app/data/trips-api.ts`, `src/app/maps/maps-api.ts`); `ng serve` proxies `/api` to it (`proxy.conf.json`). No IndexedDB store.
- The service listens on `127.0.0.1:4310` by default and answers only to local host names. It accepts JSON bodies only (`content-type: application/json`, at most 1 MB), so a cross-site page cannot post to it without a preflight it never allows.
- Settings: defaults, then `server/config.local.json` (git-ignored; see `server/config.example.json`), then `HOBO_HOST`, `HOBO_PORT`, `HOBO_DATA_DIR`, `HOBO_MAP_PROVIDER`, `HOBO_ORS_API_KEY`, `HOBO_ORS_BASE_URL`, `HOBO_ORS_TIMEOUT_MS` (default 10000), `HOBO_OSRM_BASE_URL`, `HOBO_OSRM_TIMEOUT_MS` (default 10000), `HOBO_NOMINATIM_BASE_URL` (place search without a key; unset keeps the routing provider's own search), `HOBO_LEG_CACHE_MAX_AGE_DAYS`, `HOBO_SHARE_PORT` ([share page](#share-page); unset or empty: no share page). API keys never leave `server/`. The data folder (`server/data/` by default) is git-ignored.
- The server runs its TypeScript directly with Node's type stripping, so the shared model under `src/app/core/` imports other files only with `import type`.

## Place

A place is anything worth visiting, added as soon as it is found and filled in later.

| Field | Type | Empty value | Rule |
|---|---|---|---|
| `name` | text | (required) | trimmed, 1 to 200 characters |
| `description` | text | `''` | at most 10,000 characters |
| `images` | file names | `[]` | references to sanitized JPEG/PNG/WebP files in `<dataDir>/images` (EXIF/GPS stripped on import, max 5 MB per file); plain names, no paths, at most 100 |
| `category` | text or null | `null` | at most 100 characters; blank becomes null |
| `tags` | list of text | `[]` | trimmed, de-duplicated, each 1 to 50 characters, at most 50 |
| `notes` | text | `''` | at most 10,000 characters |
| `privateNotes` | text | `''` | at most 10,000 characters; never on a share page, in a GPX, KML or printed itinerary, or in an MCP answer (F-008-T07) |
| `location` | `{ lat, lng }` or null | `null` | decimal degrees, lat −90 to 90, lng −180 to 180 |
| `timeSpent` | `2h`, `half-day`, `full-day` or null | `null` | time on site, queues and movement on site included: 120, 240 or 480 minutes (`timeSpentMinutes`) |

The store adds `id` (a UUID), `createdAt` and `updatedAt` (ISO timestamps). Validation (`validateNewPlace`, `validatePlacePatch`) is one pure function pair used by the service; it reports every error at once and rejects unknown fields.

## Places API

| Method and path | Body | Answer |
|---|---|---|
| `GET /api/places` | | 200, places in the order they were added |
| `POST /api/places` | a new place (a name is enough) | 201 with the place and its `location` header; 400 with `errors` |
| `GET /api/places/:id` | | 200 or 404 |
| `PATCH /api/places/:id` | the fields to change; `null` clears category, location and time spent; `images` can only reorder or remove the place's own images (any other name is a 400), and a removed one loses its file and credit when no place uses it | 200, 400, 404 or 412 |
| `POST /api/places/taxonomy` | `{ kind: "category" | "tag", source, target }`; `target: null` clears the category or removes the tag; all matching places change in one transaction, merged tags are de-duplicated | 200 with changed places; 400 for invalid fields or a no-op destination |
| `DELETE /api/places/:id` | | 204 or 404; 409 with every trip name when a trip references the place (also unlinks unreferenced place images) |
| `POST /api/places/:id/images` | raw JPEG, PNG or WebP bytes (`<= 5 MB`) | 201 with updated place (content-sniffed by magic bytes & container structure, EXIF/GPS/XMP/comments stripped, and of PNG and WebP only the parts needed to show the picture kept, saved under `<dataDir>/images/<uuid>.<ext>`); 400, 404, 413 (refused from `Content-Length` before the body is read) or 415 |
| `GET /api/places/:id/images/:name` | | 200 with `nosniff` and `default-src 'none'` CSP, or 404 |
| `DELETE /api/places/:id/images/:name` | | 204 or 404 |
| `GET /api/places/:id/attributions` | | 200 with `{ <image name>: { source, licence, author, url } }` for the place's images that have a credit (F-018-T04; set by `hobo_set_place_image`), or 404 |

Errors are `{ "errors": [ ... ] }`. Other answers: 405 (method), 413 (body too large), 415 (not JSON), 421 (not a local host name).

## Trip and settings

A trip (`src/app/core/trip.ts`) spans one or more calendar days (`YYYY-MM-DD`, inclusive) with a start (`from`), an end (`to`), and ordered stop references per day. Dates are calendar days with no time or time zone: the helpers count them in UTC, so the server's zone and daylight-saving changes never add or drop a day.

| Field | Type | Default on create | Rule |
|---|---|---|---|
| `name` | text | (required) | trimmed, 1 to 200 characters |
| `startDate` | `YYYY-MM-DD` | (required) | valid calendar date |
| `endDate` | `YYYY-MM-DD` | (required) | valid calendar date, `>= startDate`, at most 366 days |
| `from` | `{ name, location, placeId }` or `null` | `settings.home` | endpoint; if `placeId` is set, the place must exist |
| `to` | `{ name, location, placeId }` or `null` | `settings.home` | endpoint; if `placeId` is set, the place must exist |
| `days` | `{ date, stops }[]` | empty `stops` for each date in `[startDate..endDate]` | dates match `datesBetween(startDate, endDate)` in order; each stop is an existing `place.id` |

Pure helpers in `src/app/core/trip.ts` (`datesBetween`, `reconcileTripDays`, `moveTripDays`, `stopsOutside`, `addTripStop`, `removeTripStop`, `moveTripStop`, `tripPlaceIds`) keep date-range reconciliation and stop reordering in the framework-free core.

A trip that moves keeps its plans (owner, 2026-12-28, F-042): when the start moves, every stop of every plan moves by the same number of days, also when the end stays as it is; when only the end changes, nothing moves. Only a trip that gets shorter loses stops, those past its last day. The trip editor says before Save that the stops move and by how many days, and names the stops past the last day with their plan; until Save they stay in the form, and a later end shows them again. Save sends one request and the server writes one row, so it changes everything or nothing. A trip holds no other data with a date: no day notes, bookings or times.

| Method and path | Body | Answer |
|---|---|---|
| `GET /api/settings` | | 200 with `{ home }` |
| `PATCH /api/settings` | `{ home }` (`TripEndpoint` or `null`) | 200 or 400 |
| `GET /api/trips` | | 200, trips in the order they were added |
| `POST /api/trips` | a new trip (`from` and `to` default to `settings.home`) | 201 with the trip and its `location` header; 400 with `errors` |
| `GET /api/trips/:id` | | 200 or 404 |
| `PATCH /api/trips/:id` | fields to change; when `startDate` moves, the stops of every plan move by the same number of days (day 1 stays day 1); stops past the new last day are dropped, days added at the end are empty; `days`, when sent, are the active plan's days on the new dates | 200, 400, 404 or 412 |
| `DELETE /api/trips/:id` | | 204 or 404 |

A write to a trip, its variants or a place's fields may name the version it read, `If-Match: "<updatedAt>"`. When it has changed since, the answer is 412 and nothing is written. The trip editor always sends it, so it cannot drop a stop that NERV or another tab added while it was open (B-020); without the header the write goes through. The place form reads the place again on Save and sends only the fields changed in it: a field that changed only elsewhere stays, and one that changed on both sides is refused. Both pages take one save at a time and are left only once it is answered; after 30 seconds without an answer they say that it may or may not have been saved (B-021).

An endpoint with a `placeId` is always read with that place's current location, whatever location was stored or sent with it; its `name` stays as written, except that `settings.home` also has the place's current name. This holds for `from`, `to` and `settings.home`, so the editor, `trip_totals` and the exports agree after a place moves.

A place that a trip uses, as a stop, start or end, is not deleted (409, above). Deleting the place used as home clears `placeId` on `settings.home`, which keeps the place's last location, in the same SQLite transaction.

## Share page

A trip can be shown read-only to someone without Hobo, by a secret link: `/s/<token>`, where the token is 256 random bits. Links are made and revoked through the API only; the app has no button for it.

| Method and path | Body | Answer |
|---|---|---|
| `GET /api/trips/:id/shares` | | 200 with every share of the trip, revoked and expired ones too: `{ token, tripId, createdAt, expiresAt, revokedAt }`; 404 |
| `POST /api/trips/:id/shares` | `{}`, or `{ expiresAt }`: a future date and time, or `null` for no expiry | 201 with the share; 400 or 404 |
| `DELETE /api/trips/:id/shares/:token` | | 204, also when it was already revoked; 404 |
| `GET /api/share-page` | | 200 with `{ port }`: the port the share page is open on now, or `null` |

- **Its own listener:** `server/share.ts` runs only when `sharePort` is set (`server/config.local.json` or `HOBO_SHARE_PORT`), always on `127.0.0.1`, whatever `host` says. It answers `GET` and `HEAD` of `/s/<token>` and `/s/<token>/img/<name>` and nothing else, and the editing port does not serve share pages. So a tunnel such as Tailscale Funnel, pointed at the share port, can reach the share pages and never the app or `/api`. The installed service has a share page only when its install names a port (below).
- **Shown:** the trip's name and dates and, for each day of the active plan, its stops in order: name, category, description, notes and photos, each photo with its credit when it has one (author, licence and source, with the link). The page reads the trip as it is now, so a later change shows at once. Credits saved before the page showed them, author names included, are public on links made earlier too (B-022).
- **Left out:** private notes, coordinates, the trip's start and end points, tags, time on site, distances and times, and the other plans. A stop is shown under its own name even when it is the place used as home, and notes are shown as written: an address typed there is public to whoever has the link.
- **Photos:** only those of the shown stops, stripped of EXIF and GPS again on the way out; their file names are visible in the page.
- **Refusals:** an unknown, revoked or expired token gets the same 404. Deleting the trip deletes its shares. Pages are not cached or indexed, and run no script.

## Map provider adapter and leg cache

`src/app/maps/map-provider.ts` defines the swappable `MapProvider` contract (`route`, `matrix`, `geocode`, `autocomplete`, and tile layer defaults), request validators, canonical 6-decimal coordinate keys, and `cachedMapProvider`. Distances inside the adapter and cache are whole metres and travel times are whole minutes.

Provider implementations run in `server/` (`server/map-adapter.ts`, `server/ors-provider.ts`, `server/osrm-provider.ts`), reading `mapProvider` and `openRouteServiceApiKey` from `server/config.local.json` (or `HOBO_MAP_PROVIDER` / `HOBO_ORS_API_KEY`) and sending the OpenRouteService key only in the `Authorization` header. Cached legs live in the `leg_cache` table keyed by `(provider, profile, from_key, to_key)` so trip edits and what-if comparisons reuse known legs without re-querying the upstream provider, and matrix updates preserve previously cached route polylines. A matrix-only leg has no polyline, so `route` still fetches the line once. A leg older than `legCacheMaxAgeDays` (default 30) is a miss and is fetched again.

With `mapProvider: "osrm"` (F-013) routes and matrices come from a self-hosted OSRM at `osrmBaseUrl` (no key; unset gives `missing_key`, 503). The base URL comes only from local config, must be plain http or https (no credentials, query or fragment), and the server refuses redirects, so no request can steer it to another host. OSRM's `NoRoute` and `NoSegment` give `unreachable_route` (as ORS 2009 and 2010 do), a 429 gives `quota_exceeded`, other refusals `upstream_error` with the OSRM text in the server log only. Hobo profiles map to OSRM's `car`, `bike` and `foot`; one `osrm-routed` serves the one profile it was built with. OSRM has no place search: geocode and autocomplete answer 501 `upstream_error` until a geocoding provider exists (F-013-T02). Legs are cached under provider `osrm`, apart from ORS legs.

| Method and path | Body / query | Answer |
|---|---|---|
| `POST /api/maps/route` | `{ from, to, profile? }` | 200 with `RouteResult` (`distanceMetres`, `travelMinutes`, `geometry`, `cached`); 400, 422, 429, 502 or 503 |
| `POST /api/maps/matrix` | `{ points, profile? }` (2–50 points) | 200 with `MatrixResult`; 400, 422, 429, 502 or 503 |
| `GET /api/maps/geocode` | `?q=<text>&limit=<1..20>` | 200 with `GeocodeCandidate[]`; 400, 429, 501, 502 or 503 |
| `GET /api/maps/autocomplete` | `?q=<text>&limit=<1..20>` | 200 with `GeocodeCandidate[]`; 400, 429, 501, 502 or 503 |

Map errors include `{ code, errors }` (`missing_key`, `invalid_key`, `quota_exceeded`, `unreachable_route`, `upstream_error`, `bad_request`) and never echo provider secrets or raw provider text (other provider refusals are logged on the server). A `/api/maps` request whose `Sec-Fetch-Site` is present and not `same-origin` or `none` gets 403, so a cross-site page cannot spend the quota. Geocode and autocomplete answers are reused for 10 minutes. `MapsApi` maps them into user-facing `MapsApiError` instances.

The map itself is `MapView` (`src/app/maps/map-view.ts`, F-007-T02): Leaflet with the provider's tile layer (OpenStreetMap, no key) and visible attribution. It takes markers and route lines as inputs, emits a wrapped coordinate on map click or from its keyboard-operable centre button, and calls no service; pages pass it the `geometry` of the legs `MapsApi` answered (cached legs included). Leaflet's stylesheet loads globally from `angular.json`.

## MCP endpoint

`POST /mcp` on the local service (`server/mcp.ts`, F-011-T01) is an MCP server: JSON-RPC 2.0, one message per request, answering `initialize`, `ping`, `tools/list` and `tools/call` (a notification gets 202; GET gets 405). It speaks two generations of the protocol, told apart per request (below). An argument of the wrong type, or a `day` not `YYYY-MM-DD`, is refused with a message. It has the same local-host and JSON content-type guards as `/api`, and the tools in this table only read; the write tools follow the contract below (F-018). A change to this table tells NERV's pack owner.

| Tool | Arguments | Answer |
|---|---|---|
| `list_places` | `category?`, `tag?`, `query?` (text in the name) | places: `id`, `name`, `description`, `category`, `tags`, `location`, `timeSpent`, `imageCount`, `firstImageUrl` (the path of the first image on this service, `/api/places/<id>/images/<file>`, or `null`; F-011-T05, for nerv:F-143-T03); no notes; the home place only as below, with `isHome: true` |
| `get_trip` | `trip` (id or name; a name match ignores case and may be part of the name; a part that matches two or more trips is an error that lists them, and a full name several trips share is an error that gives the dates and id of each) | `id`, `name`, dates, `from`, `to`, active variant name, and per day the stops with their names; a start, end or stop that is home as below; an unknown trip is an error that lists the trip names |
| `trip_totals` | `trip` (id or name), `day?` (`YYYY-MM-DD`) | per day and `total`: `distanceMetres`, `travelMinutes`, `stayMinutes`, `totalMinutes`, `missingLegs`; legs come from the configured provider through the leg cache, and a leg it cannot route is counted in `missingLegs` and left out, and `providerError` (`code` such as `missing_key`, `invalid_key`, `quota_exceeded`, and `message`) says why; `homeLegsRounded` counts the legs to or from home, which are rounded as below; with `day` only that day's legs are routed, a repeated point pair once, at most 4 at a time |

NERV checks its models on these tools with the Gauntlet pack [`evals/gauntlet/hobo-v1.json`](../evals/gauntlet/hobo-v1.json) (F-011-T03): tool choice and scope (a day, the whole trip, an unclear trip asks), answers read from a `trip_totals` payload exactly as returned, arrival times from a start time with the trip's own numbers in the prompt, in Italian and English, against invented data. Write cases (F-018-T05, pack 1.1.0): "Aggiungi Rocca Calascio al trip di agosto" first calls `hobo_find_place`, then, given its one candidate, proposes `hobo_add_place_to_trip` with the trip's id for the owner's approval (`{"action":"propose",…}`, a separate decision from a read's `use-tool`); two candidates for one name are asked back; "metti questa foto a Rocca Calascio" with a URL and its credit proposes `hobo_set_place_image`, and "al castello" with two saved castles is asked back; each in Italian and English, regression and holdout. Home cases (F-003-T06, pack 1.2.0), exact JSON values: a trip that starts at Home has start `Home` and nothing to fill in; a total with `homeLegsRounded` above 0 is approximate, and one with 0 is exact, also for a day inside a trip that has rounded legs (F-003-T07, pack 1.3.0); where home is, is private, with no area. `server/gauntlet-home.test.ts` holds their prompts to what the tools really say and return. They catch a model that guesses or invents where home is, asks to fill it in, or gives a rounded total as exact or an exact one as rounded. They cannot catch a leak: no prompt holds home's real name, address or point, and keeping those out of the answers is tested in `server/mcp-home.test.ts`. They also cannot tell how a model words this in a chat answer. `npm run check:gauntlet` validates it in CI with the pinned `@voidbrain/gauntlet-protocol` (the artifact in `vendor/`, see `vendor/gauntlet-protocol.json`), and `server/gauntlet-pack.test.ts` fails when a case names a tool or argument `MCP_TOOLS` does not register. Skipped, because no model choice is involved: route totals, what-if, providers and the leg cache (deterministic, their own tests), Google place data (F-014) and self-hosted routing (F-013); date arithmetic belongs to Gauntlet's scheduling-time-v1.

### Protocol revisions (F-039-T06)

- **2025-06-18 and older:** the client starts with `initialize`, and every JSON-RPC answer is HTTP 200.
- **2026-07-28** (`server/mcp-revision.ts`): no handshake. A request is of this revision when its `params._meta` names a protocol version, or its `MCP-Protocol-Version` header names this revision or a later one. The methods are `server/discover`, `tools/list` and `tools/call`, with the same tools.
  - `_meta` must carry `io.modelcontextprotocol/protocolVersion` and `io.modelcontextprotocol/clientCapabilities`; `io.modelcontextprotocol/clientInfo` is optional. Missing or malformed: 400, `-32602`.
  - The headers `MCP-Protocol-Version`, `Mcp-Method` and, for `tools/call`, `Mcp-Name` (plain or `=?base64?…?=`) must equal the body. If not: 400, `-32020`, and no tool runs.
  - Another version: 400, `-32022`, with the supported one. Another method, `ping` and `initialize` included: 404, `-32601`.
  - Every result has `resultType: "complete"` and the server's name in `_meta`; `server/discover` and `tools/list` also say `ttlMs: 0` and `cacheScope: "private"`, so a client asks again instead of keeping an old list.
- **Why it stays hand-written:** the service runs on Node alone, with no npm package at run time, and the new revision needed one small file. The official package (`@modelcontextprotocol/server`) would add a run-time dependency to serve three methods, and the tools already check their own arguments. Reconsider it if Hobo needs streaming, subscriptions or sign-in.

### Home in the answers (F-003-T05)

The answering model may run in the cloud, so it learns that a trip starts at Home, not where that is. Home is the place chosen with **Use as home**, and any saved place or trip end at exactly the same point or with home's name, in any capitals or spacing and at any distance: a namesake far away is hidden too, which is the safe mistake. A trip end linked to a saved place is judged by that place's present name and point as well as by what the trip was saved with. `src/app/core/home.ts` holds that one meaning (`homeCheck`), and `server/home-privacy.ts` applies it to every read tool, so several entries can be `isHome`:

- `list_places`: `name` is `Home`, `isHome` is `true`, `location` is `null` and every other detail is empty; its `id` stays, so a stop can still be added. Filters see only that, so a guess of its real name, category or tag finds nothing.
- `get_trip`: a start or end that is home is `{ name: "Home", location: null, placeId, isHome: true }`; a stop there is named `Home`.
- `trip_totals`: each leg with home at either end, also between two places that both count as home, is rounded to 10 km and 15 minutes, and to at least that, before it is added up. The other legs are exact. `homeLegsRounded` above 0 means the numbers are approximate.

What stays visible: that a place is home and which trips use it; its rounded distance from each stop, which together point to a wide area; how long a stay there lasts, in the totals; what the owner wrote elsewhere, such as a trip's name or another place's description. A start or end that is not home keeps its name and coordinates, also when it is another private address. Before a home is chosen, and after it is removed, it is shown like any other place. Adding a place through the write tool at exactly home's point, or with its name, would show as `Home` and so confirm the guess; that call needs the owner's approval each time. The page and `/api` on this Mac are unchanged. A GPX or KML file leaves home out, as a start, an end or a stop, unless **Include home** is chosen for it (F-008-T08). Home is read again for each export, and no file is made if that fails; the message says what is left out, whether home is in the file, and where home's name still is, such as the trip's name. It also says when the trip was changed elsewhere after it was opened here, because the file holds the trip as saved now (F-008-T12). A file exported before home was chosen has it.

### Write tools (contract, F-018-T01)

Written before code: F-018-T02 builds `hobo_find_place` and `hobo_add_place_to_trip`, F-018-T03 `hobo_set_place_image`. Owner decision 2026-11-26 ("yes to both"): NERV adds places to a trip by chat ("aggiungi Rocca Calascio al trip di agosto") and sets a place's image from chat (nerv:F-143), each behind NERV's approval. Consumer: NERV's chat; contract row "Item image attach" in coordinator `docs/DOMAINS.md`, "Distributed contracts". The owner writes in Italian: tool descriptions stay in English, and the Gauntlet cases come in Italian and English (F-018-T05).

| Tool | Arguments | Answer |
|---|---|---|
| `hobo_find_place` (reads) | `query` (1 to 200 characters), `limit?` (1 to 10, default 5) | geocoded candidates from the configured provider: `name`, `address`, `lat`, `lon`, `providerId`; none is an empty list, not an error |
| `hobo_add_place_to_trip` (CHANGES DATA) | `tripId`; exactly one of `candidate` (`{ name, lat, lon, address?, providerId? }`, as `hobo_find_place` returned it) or `placeId` (a saved place); `day?` (`YYYY-MM-DD`, a day of the trip; default its last day); `requestId` | the stop is appended to that day of the trip's active plan; a candidate first becomes a new place with its name and location. Answer: `tripId`, `placeId`, `placeCreated`, `day`, `position` (1-based) |
| `hobo_set_place_image` (CHANGES DATA) | `placeId`; `image`: exactly one of `{ base64 }` (the bytes) or `{ url }` (`https:` only, fetched by the service, no redirect to another scheme); `attribution`: `{ source, licence, author, url }` (`source` and `licence` 1 to 100 characters, `author` at most 200, `url` an `https:` link or empty for the owner's own image); `requestId` | the image passes the same checks as `POST /api/places/:id/images` (JPEG, PNG or WebP by content, at most 5 MB, metadata stripped) and is added to the place's `images` with its attribution stored next to it (the gallery credit line is F-018-T04). Answer: `placeId`, `image` (the stored file name), `attribution` |

- **Annotated as writes:** both write tools declare `annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true }` and their description starts with "CHANGES DATA:", so NERV's gate asks the owner before the call. `hobo_find_place` declares `readOnlyHint: true`. Nothing removes or replaces data: no delete or move tool.
- **Idempotent by `requestId`:** a string of 1 to 100 characters the caller chooses per intended change. The service keeps each write tool's first answer by `requestId`; a repeated `requestId` returns that first answer and writes nothing, whatever the other arguments say.
- **Refusals name the field:** an invalid call writes nothing and answers a tool error (`isError: true`) whose text starts with the field, for example `day: 2026-09-01 is not a day of Agosto in Abruzzo (2026-08-10 to 2026-08-14)`, `placeId: no saved place has this id`, `image: give base64 or url, not both`, `image: not a JPEG, PNG or WebP image`. An unknown or ambiguous `tripId` lists the trip names, as `get_trip` does. A provider failure in `hobo_find_place` answers `providerError` as `trip_totals` does.
- Same guards as the read tools: local host names only, JSON bodies only; base64 images count against a 7 MB body limit on `/mcp` only.
- **Built (F-018-T03):** `hobo_set_place_image` (`server/mcp.ts`). A `url` is fetched by `server/image-fetch.ts`: `https:` only, no user name in the link, at most 3 redirects each checked again, 10 s for the whole fetch, nothing kept past 5 MB; every address the host name resolves to must be public (no private, loopback, link-local, CGNAT, documentation, multicast or IPv4-mapped range), checked inside the connection's own lookup so the address checked is the one connected to, and an address literal is checked before any request. The attribution goes to `image_attributions` with the file name and leaves with the image; the answer is kept in `write_requests` (only a call that wrote: a refused call may be sent again with the same `requestId`); a repeated `requestId` returns the first answer even when `placeId` or `image` differ. The IPv6 ranges refused also cover IPv4-compatible (`::/96`), 6to4 (`2002::/16`), local NAT64 (`64:ff9b:1::/48`), Teredo (`2001::/32`) and site-local (`fec0::/10`), and IPv4 adds the 6to4 relay `192.88.99.0/24`; a refusal names the host, never the address it resolved to.
- **Built (F-018-T02):** `hobo_find_place` and `hobo_add_place_to_trip` (`server/mcp.ts`). `hobo_find_place` calls the service's geocoder (`maps.geocode`, the provider behind `GET /api/maps/geocode`) and answers `{ candidates }`, each candidate's `name` the label up to its first comma and `address` the whole label; `providerId` is `null` because `GeocodeCandidate` carries no provider id yet. A provider failure answers `{ candidates: [], providerError }`. `hobo_add_place_to_trip` finds the trip as `get_trip` does (id, full or partial name) and appends the stop through `store.addStopToTrip`: the new place (name and location only; `address` and `providerId` are checked, not stored), the trip's active plan and the `write_requests` answer in one transaction. A day already holding 100 stops is refused (`day: … already has 100 stops`); an argument the schema does not name is refused by name (`dya: not an argument of hobo_add_place_to_trip`), so a misspelled `day` never lands on the last day; a geocoder failure that is not a provider error says `The place search failed.` Arguments are checked by hand, as in `hobo_set_place_image`, not with zod (no zod in the service).

## The service on the Mac

`npm run service -- install | status | restore | keep | uninstall` (F-037, `server/service.ts`) keeps Hobo running as the launchd agent `com.voidbrain.hobo`: it starts at login and again when it stops.

- **One address:** `http://127.0.0.1:4330` serves the built app (`server/page.ts`), `/api` and `/mcp`, so the page and NERV read the same data. The port is fixed, so NERV's registration stays valid. Loopback only: the agent's environment wins over the local settings, `sharePort` included.
- **Share page:** off, until `npm run service -- install --share-port 4311` names its port (F-008-T13). Later installs keep it, `--share-port off` ends it, an uninstall forgets it, and `status` says where it is. An install refuses a port that another program uses. When another program takes it later, Hobo runs without the share page and tries again every 30 s; `status` and `service.log` say so (F-008-T14). With Tailscale Funnel on, visitors then reach that other program, and it sees their secret links: turn Funnel off until the page is back (`tailscale funnel --https=443 --set-path=/s off`).
- **Its own copy:** `~/.hobo/app` holds the server and the built page, made from the checkout at each install; a branch switch or an `npm ci` never reaches it. Installing again is the update. The agent names Homebrew's `opt/node` link, which survives a Node upgrade.
- **Data:** `~/.hobo/data`. The first install copies the checkout's data folder (or `--from`) with the backup below, rows still in the `-wal` file included, refuses while a program has it open, compares the counts of places, trips and images, and never writes to the original. A later install keeps the service's data. Uninstalling keeps it too. Settings with the API keys: `~/.hobo/config.local.json`, copied once, readable only by the owner.
- **Updates:** the new version is complete before the old one stops. An update or a restore goes on only once the old server has let go of `server.lock`, which it does last, after its final write; the free port comes earlier (B-018). Then the data's snapshot, the old program and its agent file go to `~/.hobo/before-update/`, before the new version starts. If it never started, the old one runs again. Otherwise one rule covers a failed, slow or interrupted update: while a snapshot is in that folder nothing is installed, and it leaves only when the installed version answers with no fewer places, trips and images than the snapshot (`install` and `status` look), when the owner says the missing ones were deleted by hand (`npm run service -- keep`), or when the owner goes back. `npm run service -- restore` copies snapshot and old version first, then stops Hobo, removes its agent file, so that a restart of the Mac in the middle starts nothing on an empty folder (B-017), sets the present data aside (`data.failed-<time>`, never deleted), swaps them in and starts; it can be run again if it was cut. A snapshot that leaves the folder joins `~/.hobo/backups` (the last five are kept). A first install that fails leaves nothing. Another `--label` (a rehearsal) has its own folder, `~/.hobo-<label>`.
- **One server per data folder:** the server holds `server.lock` there while it runs; a second one refuses to start. `npm run server` is for development: it keeps using the checkout's `server/data/`, a separate copy once the service is installed, and says so when it starts.
- **NERV's grants:** the reads as `read`. The write tools as `irreversible`: NERV shows the approval card on every call only for that class; `write-external` would go to a vote without the owner. Steps: [owner page](acceptance/f-037-t02-hobo-service.md).

## Storage

One SQLite file, `hobo.sqlite`, in WAL mode. The `places`, `settings`, `trips` and `leg_cache` tables are `STRICT`, as are `shares`, `image_attributions` (an image's source, licence, author and link, by file name, F-018-T03) and `write_requests` (a write tool's first answer by `requestId`); list/object fields (`tags`, `images`, `from_point`, `to_point`, `days`, `geometry`) are JSON text. Schema changes are numbered migrations recorded in `PRAGMA user_version`: append one, never edit one.

## Backup

`npm run backup -- <backupDir> [--keep N]` writes `hobo-backup-<time>/` (a `VACUUM INTO` snapshot of `hobo.sqlite`, safe while the service runs, and the place images), written under a temporary name and kept to the newest 7 by default; `npm run backup -- restore <backup> <cleanDataDir>` copies one back into an empty folder (F-019-T01, `server/backup.ts`). A database that another program keeps to itself is waited for up to ten seconds; then the backup stops with a message and leaves nothing. The service's updates use the same function.

With the service installed, name its data: `HOBO_DATA_DIR=~/.hobo/data npm run backup -- <backupDir>`; without it the checkout's own copy is saved.

**The copy outside the Mac (F-019-T04, `server/nightly-copy.ts`, `server/seal.ts`).** The installed service makes one encrypted copy a night in iCloud Drive, `NERV-backups/hobo/mac-<8 characters>/` (the solution's shared place, fpvbuddy:F-016-T02), at its first chance after 03:30: it looks when it starts and every ten minutes, so a Mac that slept catches up. This replaced the script and templates of F-019-T02: no second job, and the program that makes the copy can say how it stands.

- **Encrypted on the Mac** for `backupPublicKey` in `~/.hobo/config.local.json`, in 𖣂 NERV's own format and with its key (`nerv backup keygen`): the owner keeps one private key and one passphrase, both away from the Mac, which cannot open its copies. The place images travel inside the database file. The plain snapshot exists only in `~/.hobo/copying/` (private) during a run, and is cleared at the start and after.
- **Pruned to seven, only Hobo's own exact file names,** and only after a new copy arrived. Nothing mirrors or empties the folder, so another project's files and the copies of an earlier Mac stay.
- **One folder per installation:** its name comes from a hash of the Mac's hardware id and the user's home folder, so it stays the same over updates, and two Macs on one iCloud account neither count nor delete each other's copies. A rehearsal (another `--label`) makes no copies and takes no key.
- **Told when it is missing:** `GET /api/backup`, `service status` and the start page give the last copy's date, or a warning. They look at iCloud Drive at that moment, so a present problem shows at once, also while the last copy is fresh: no key, iCloud Drive off, `NERV-backups` missing (never made in its place), macOS permission, a failed run, or no copy for two days. An empty file or one dated in the future is no copy and is left alone. They say "in the iCloud Drive folder", because Apple's upload is not checked.
- **Not in the copy:** `config.local.json` with the API keys. Places and images over 2 GB are refused with a warning.
- iCloud Drive is reached only asynchronously: macOS may hold a call back until the owner allows it, and Hobo goes on answering.

To restore: [owner page](acceptance/f-019-t03-icloud-copy.md).
