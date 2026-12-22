import { existsSync, readFileSync, realpathSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolve, sep } from 'node:path';
import type { ImageAttribution, Place } from '../src/app/core/place.ts';
import { activeVariant } from '../src/app/core/trip.ts';
import { mimeForImageName, sanitizeImage } from './images.ts';
import type { PlaceStore } from './store.ts';

// A token is 32 random bytes in base64url: 43 characters.
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const SAFE_IMAGE_NAME = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,127}$/;

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-robots-tag': 'noindex, nofollow',
  'cache-control': 'private, no-store',
};

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A revoked, expired and unknown token look the same to the caller. */
function notFound(res: ServerResponse) {
  res.writeHead(404, { ...SECURITY_HEADERS, 'content-type': 'text/plain; charset=utf-8' });
  res.end('Not found');
}

/** The words of the place gallery (place-images.ts): author, licence and source, linked when it has a link. */
function creditLine(credit: ImageAttribution | undefined): string {
  if (!credit) return '';
  const source = escapeHtml(credit.source);
  const parts = [credit.author, credit.licence].filter((part) => part !== '').map(escapeHtml);
  parts.push(
    credit.url ? `<a href="${escapeHtml(credit.url)}" rel="noreferrer">${source}</a>` : source,
  );
  return `<p class="credit">${parts.join(' · ')}</p>`;
}

function renderTrip(
  token: string,
  trip: { name: string; startDate: string; endDate: string },
  days: { date: string; places: Place[] }[],
  creditOf: (image: string) => ImageAttribution | undefined,
): string {
  const body = days
    .map((day) => {
      const stops = day.places
        .map((place) => {
          const photos = place.images
            .filter((name) => mimeForImageName(name) !== null && SAFE_IMAGE_NAME.test(name))
            .map(
              (name) =>
                `<img src="/s/${token}/img/${encodeURIComponent(name)}" alt="Photo of ${escapeHtml(place.name)}" loading="lazy">${creditLine(creditOf(name))}`,
            )
            .join('');
          return `<li><h3>${escapeHtml(place.name)}</h3>${
            place.category ? `<p class="meta">${escapeHtml(place.category)}</p>` : ''
          }${place.description ? `<p>${escapeHtml(place.description)}</p>` : ''}${
            place.notes ? `<p>${escapeHtml(place.notes)}</p>` : ''
          }${photos}</li>`;
        })
        .join('');
      return `<section><h2>${escapeHtml(day.date)}</h2>${
        stops ? `<ol>${stops}</ol>` : '<p class="meta">No stops.</p>'
      }</section>`;
    })
    .join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(trip.name)}</title>
<style>
:root{color-scheme:light dark;font-family:system-ui,sans-serif;line-height:1.5}
body{max-width:40rem;margin:0 auto;padding:1rem}
img{max-width:100%;height:auto;border-radius:.5rem;margin:.25rem 0}
.meta{opacity:.7;margin:0}
.credit{font-size:.875rem;margin:0 0 .5rem;overflow-wrap:anywhere}
</style></head><body>
<h1>${escapeHtml(trip.name)}</h1>
<p class="meta">${escapeHtml(trip.startDate)} to ${escapeHtml(trip.endDate)}</p>
${body}
</body></html>
`;
}

/**
 * The only handler a public listener (Tailscale Funnel, F-008-T05) serves: GET and HEAD of /s/<token>
 * and /s/<token>/img/<name>. It has no write route and no other path; the editing API is on the
 * local handler, which has no /s route. The page shows a stop's notes (owner 2026-12-14, "public
 * notes too") and leaves out coordinates and the trip's start and end points.
 */
export function shareHandler(
  store: PlaceStore,
  imagesDir: string,
  now: () => Date = () => new Date(),
) {
  return (req: IncomingMessage, res: ServerResponse) => {
    try {
      const path = new URL(req.url ?? '/', 'http://localhost').pathname;
      const match = /^\/s\/([^/]+)(?:\/img\/([^/]+))?\/?$/.exec(path);
      if (!match) return notFound(res);
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { ...SECURITY_HEADERS, allow: 'GET, HEAD' });
        res.end();
        return;
      }
      const token = match[1]!;
      const share = TOKEN.test(token) ? store.getShare(token) : undefined;
      if (
        !share ||
        share.revokedAt !== null ||
        (share.expiresAt !== null && Date.parse(share.expiresAt) <= now().getTime())
      )
        return notFound(res);
      const trip = store.getTrip(share.tripId);
      if (!trip) return notFound(res);

      const variant = activeVariant(trip.variants, trip.activeVariantId);
      const days = variant.days.map((day) => ({
        date: day.date,
        places: day.stops.flatMap((id) => store.get(id) ?? []),
      }));

      if (match[2] === undefined) {
        const html = renderTrip(token, trip, days, (image) => store.imageAttribution(image));
        res.writeHead(200, {
          ...SECURITY_HEADERS,
          'content-type': 'text/html; charset=utf-8',
          'content-security-policy':
            "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
        });
        res.end(req.method === 'HEAD' ? undefined : html);
        return;
      }

      const name = decodeURIComponent(match[2]);
      const shown = days.some((d) => d.places.some((p) => p.images.includes(name)));
      const mime = mimeForImageName(name);
      const root = resolve(imagesDir);
      const file = resolve(root, name);
      if (!shown || !mime || !SAFE_IMAGE_NAME.test(name) || !file.startsWith(root + sep))
        return notFound(res);
      if (!existsSync(file)) return notFound(res);
      // A symlink in the images folder must not lead outside it.
      if (!realpathSync(file).startsWith(realpathSync(root) + sep)) return notFound(res);
      // Stripped again on the way out: a file stored before the upload rule, or edited on disk, never leaks.
      const clean = sanitizeImage(readFileSync(file));
      if (!clean.ok) return notFound(res);
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        'content-type': clean.mime,
        'content-length': String(clean.data.length),
        'content-security-policy': "default-src 'none'",
      });
      res.end(req.method === 'HEAD' ? undefined : clean.data);
    } catch {
      notFound(res);
    }
  };
}
