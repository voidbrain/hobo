import {
  type GeocodeCandidate,
  type GeocodeRequest,
  type MapProvider,
  parseLngLatPair,
} from '../src/app/maps/map-provider.ts';
import { MapProviderError } from './map-adapter.ts';

/** How long one Nominatim call may take before it counts as an upstream error. */
const DEFAULT_NOMINATIM_TIMEOUT_MS = 10_000;

interface NominatimOptions {
  /** From local config only (`nominatimBaseUrl`), never from a request. */
  readonly baseUrl: string;
  readonly fetchImpl?: typeof fetch;
  /** Milliseconds per call; defaults to `DEFAULT_NOMINATIM_TIMEOUT_MS`. */
  readonly timeoutMs?: number;
  /** Server-side log for upstream details the user does not see; defaults to `console.error`. */
  readonly log?: (message: string) => void;
  /** Clock and wait for the one-request-a-second spacing; tests pass fakes. */
  readonly now?: () => number;
  readonly sleep?: (ms: number) => Promise<void>;
}

/** Nominatim's usage policy: at most one request a second, and a User-Agent that names the application. */
const MIN_INTERVAL_MS = 1_000;
const USER_AGENT = 'hobo-trip-planner/1.0';

function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function parseCandidates(payload: unknown): GeocodeCandidate[] {
  if (!Array.isArray(payload)) {
    throw new MapProviderError(502, 'upstream_error', 'Nominatim returned an invalid answer.');
  }
  const results: GeocodeCandidate[] = [];
  for (const item of payload) {
    if (typeof item !== 'object' || item === null) continue;
    const row = item as Record<string, unknown>;
    // jsonv2 gives coordinates as decimal strings.
    const location = parseLngLatPair([Number(row['lon']), Number(row['lat'])]);
    const label = text(row['display_name']);
    if (!location || !label) continue;
    const address =
      typeof row['address'] === 'object' && row['address'] !== null
        ? (row['address'] as Record<string, unknown>)
        : {};
    results.push({
      label,
      location,
      country: text(address['country']),
      region: text(address['state']) ?? text(address['region']),
      locality:
        text(address['city']) ??
        text(address['town']) ??
        text(address['village']) ??
        text(address['municipality']),
    });
  }
  return results;
}

/**
 * Place search from a Nominatim instance, no key (F-013-T02). Nominatim has no autocomplete
 * endpoint, so both calls use `/search`. Calls are spaced to one a second and name the
 * application in the User-Agent (the public instance's usage policy); the public instance
 * still forbids as-you-type use, so point it at your own instance for autocomplete.
 */
export function createNominatimSearch(options: NominatimOptions): {
  geocode: MapProvider['geocode'];
  autocomplete: MapProvider['autocomplete'];
} {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_NOMINATIM_TIMEOUT_MS;
  const log = options.log ?? ((message: string) => console.error(message));
  const base = options.baseUrl.replace(/\/+$/, '');
  const now = options.now ?? (() => Date.now());
  const sleep =
    options.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  // Calls run one after another, each starting at least MIN_INTERVAL_MS after the one before.
  let queue: Promise<unknown> = Promise.resolve();
  let nextStart = 0;
  function spaced<T>(call: () => Promise<T>): Promise<T> {
    const run = queue.then(async () => {
      const wait = nextStart - now();
      if (wait > 0) await sleep(wait);
      nextStart = now() + MIN_INTERVAL_MS;
      return call();
    });
    queue = run.catch(() => undefined);
    return run;
  }

  async function search(request: GeocodeRequest): Promise<readonly GeocodeCandidate[]> {
    const url = `${base}/search?q=${encodeURIComponent(request.query.trim())}&format=jsonv2&addressdetails=1&limit=${encodeURIComponent(String(request.limit ?? 5))}`;
    let response: Response;
    try {
      // A redirect could send the call to a host the config never named: refuse it.
      response = await fetchImpl(url, {
        method: 'GET',
        headers: { accept: 'application/json', 'user-agent': USER_AGENT },
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      if (isTimeout(error)) throw timeoutError();
      throw new MapProviderError(
        502,
        'upstream_error',
        'Could not reach Nominatim. Check nominatimBaseUrl and that the search service is running.',
      );
    }
    if (response.status === 429) {
      throw new MapProviderError(
        429,
        'quota_exceeded',
        'Nominatim rate limit reached. Wait a moment and search again.',
      );
    }
    if (!response.ok) {
      log(`Nominatim ${response.status}`);
      throw new MapProviderError(
        502,
        'upstream_error',
        `Nominatim refused the request (status ${response.status}).`,
      );
    }
    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      if (isTimeout(error)) throw timeoutError();
      throw new MapProviderError(502, 'upstream_error', 'Nominatim returned malformed JSON.');
    }
    return parseCandidates(payload);
  }

  function timeoutError(): MapProviderError {
    return new MapProviderError(
      502,
      'upstream_error',
      `Nominatim did not answer within ${Math.ceil(timeoutMs / 1000)} s. Try again.`,
    );
  }

  const spacedSearch = (request: GeocodeRequest) => spaced(() => search(request));
  return { geocode: spacedSearch, autocomplete: spacedSearch };
}
