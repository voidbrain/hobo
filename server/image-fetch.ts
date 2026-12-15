import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import type { ClientRequest, IncomingMessage, RequestOptions } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { MAX_IMAGE_BYTES } from './images.ts';

// Fetching a place image by URL for hobo_set_place_image (F-018-T03): https only, public addresses only, one
// deadline for the whole fetch and nothing kept past MAX_IMAGE_BYTES. The address check runs in the
// connection's own lookup, so the address that was checked is the address connected to (no DNS rebinding).

// One list per family: a BlockList matches an IPv4 address against IPv6 rules as IPv4-mapped (::ffff:0:0/96).
const NOT_PUBLIC_V4 = new BlockList();
const NOT_PUBLIC_V6 = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const)
  NOT_PUBLIC_V4.addSubnet(net, prefix, 'ipv4');
for (const [net, prefix] of [
  ['::', 96],
  ['::ffff:0:0', 96],
  ['64:ff9b::', 96],
  ['64:ff9b:1::', 48],
  ['100::', 64],
  ['2001::', 32],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
  ['ff00::', 8],
] as const)
  NOT_PUBLIC_V6.addSubnet(net, prefix, 'ipv6');

/** True for an address on the public internet: not private, loopback, link-local, reserved or multicast. */
export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 0) return false;
  return family === 4
    ? !NOT_PUBLIC_V4.check(address, 'ipv4')
    : !NOT_PUBLIC_V6.check(address, 'ipv6');
}

export type ImageFetchResult = { ok: true; bytes: Buffer } | { ok: false; error: string };

export interface ImageFetchOptions {
  /** Resolves a host name to all its addresses; dns.lookup by default. */
  resolve?: (host: string, cb: (error: Error | null, addresses: LookupAddress[]) => void) => void;
  /** Opens the request; https.request by default. */
  request?: (options: RequestOptions, cb: (res: IncomingMessage) => void) => ClientRequest;
  timeoutMs?: number;
  maxRedirects?: number;
}

export const IMAGE_FETCH_TIMEOUT_MS = 10_000;

const defaultResolve: NonNullable<ImageFetchOptions['resolve']> = (host, cb) =>
  dnsLookup(host, { all: true }, cb);

/** Fetches an https image URL from a public address; errors start with the field, `image.url`. */
export async function fetchPublicImage(
  url: string,
  options: ImageFetchOptions = {},
): Promise<ImageFetchResult> {
  const resolve = options.resolve ?? defaultResolve;
  const request = options.request ?? httpsRequest;
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(), options.timeoutMs ?? IMAGE_FETCH_TIMEOUT_MS);
  try {
    let target = url;
    for (let hop = 0; hop <= (options.maxRedirects ?? 3); hop++) {
      const answer = await fetchOnce(target, resolve, request, deadline.signal);
      if ('redirect' in answer) {
        target = new URL(answer.redirect, target).href;
        continue;
      }
      return answer;
    }
    return { ok: false, error: 'image.url: too many redirects' };
  } catch (error) {
    if (deadline.signal.aborted) return { ok: false, error: 'image.url: the fetch timed out' };
    if (error instanceof FetchRefusal) return { ok: false, error: error.message };
    return { ok: false, error: 'image.url: the image could not be fetched' };
  } finally {
    clearTimeout(timer);
  }
}

class FetchRefusal extends Error {}

function fetchOnce(
  target: string,
  resolve: NonNullable<ImageFetchOptions['resolve']>,
  request: NonNullable<ImageFetchOptions['request']>,
  signal: AbortSignal,
): Promise<ImageFetchResult | { redirect: string }> {
  let url: URL;
  try {
    url = new URL(target);
  } catch {
    return Promise.reject(new FetchRefusal('image.url: not a valid link'));
  }
  if (url.protocol !== 'https:')
    return Promise.reject(new FetchRefusal('image.url: use an https: link'));
  if (url.username || url.password)
    return Promise.reject(new FetchRefusal('image.url: a link with a user name is not allowed'));
  const host = url.hostname.replace(/^\[(.*)\]$/, '$1');
  // An address literal is never looked up, so it is checked here.
  if (isIP(host) && !isPublicAddress(host))
    return Promise.reject(new FetchRefusal(`image.url: ${host} is not a public address`));
  const lookup: LookupFunction = (hostname, lookupOptions, cb) => {
    resolve(hostname, (error, addresses) => {
      if (error) return cb(error, '', 4);
      // The refusal names the host only: the resolved address would tell the caller about the network.
      if (addresses.length === 0 || addresses.some((a) => !isPublicAddress(a.address))) {
        const refusal = new FetchRefusal(`image.url: ${hostname} is not a public address`);
        return cb(refusal as NodeJS.ErrnoException, '', 4);
      }
      if (lookupOptions.all) return (cb as unknown as LookupAllCallback)(null, addresses);
      cb(null, addresses[0]!.address, addresses[0]!.family);
    });
  };
  return new Promise((done, fail) => {
    const req = request(
      {
        protocol: 'https:',
        hostname: host,
        port: url.port || undefined,
        path: url.pathname + url.search,
        method: 'GET',
        headers: { accept: 'image/jpeg, image/png, image/webp' },
        lookup,
        signal,
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          return done({ redirect: res.headers.location });
        }
        if (status !== 200) {
          res.resume();
          return done({ ok: false, error: `image.url: the link answered ${status}` });
        }
        const declared = Number(res.headers['content-length']);
        const tooBig = { ok: false as const, error: `image: larger than ${MAX_IMAGE_BYTES} bytes` };
        if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) {
          res.destroy();
          return done(tooBig);
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_IMAGE_BYTES) {
            res.destroy();
            done(tooBig);
          } else chunks.push(chunk);
        });
        res.on('end', () => done({ ok: true, bytes: Buffer.concat(chunks) }));
        res.on('error', fail);
      },
    );
    req.on('error', fail);
    req.end();
  });
}

type LookupAllCallback = (error: Error | null, addresses: LookupAddress[]) => void;
