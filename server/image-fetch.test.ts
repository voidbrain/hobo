import { strict as assert } from 'node:assert';
import type { LookupAddress } from 'node:dns';
import {
  createServer,
  request as httpRequest,
  type RequestOptions,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo, LookupFunction } from 'node:net';
import { afterEach, describe, it } from 'node:test';
import { fetchPublicImage, isPublicAddress, type ImageFetchOptions } from './image-fetch.ts';
import { MAX_IMAGE_BYTES } from './images.ts';

// Invented host names and documentation addresses only; nothing here reaches the internet.
const PUBLIC: LookupAddress[] = [{ address: '93.184.215.14', family: 4 }];
const resolveTo =
  (addresses: LookupAddress[]): NonNullable<ImageFetchOptions['resolve']> =>
  (_host, cb) =>
    cb(null, addresses);

describe('image URL fetch guard (F-018-T03)', () => {
  let server: Server | undefined;
  afterEach(async () => {
    if (server) {
      server.closeAllConnections();
      await new Promise((done) => server!.close(done));
      server = undefined;
    }
  });

  /**
   * A local plain-HTTP server standing in for a public https host: the fetcher's own lookup still runs (and
   * must accept the invented public address) before the shim points the socket at the local server.
   */
  async function local(handler: (res: ServerResponse, path: string) => void) {
    server = createServer((req, res) => handler(res, req.url ?? '/'));
    await new Promise<void>((done) => server!.listen(0, '127.0.0.1', done));
    const port = (server.address() as AddressInfo).port;
    const request: NonNullable<ImageFetchOptions['request']> = (opts: RequestOptions, cb) => {
      const guarded = opts.lookup as LookupFunction;
      const lookup: LookupFunction = (host, o, c) =>
        guarded(host, o, (error, address, family) => {
          if (error) return c(error, address, family);
          if (o.all)
            return (c as unknown as (e: null, a: LookupAddress[]) => void)(null, [
              { address: '127.0.0.1', family: 4 },
            ]);
          c(null, '127.0.0.1', 4);
        });
      return httpRequest({ ...opts, protocol: 'http:', port, lookup }, cb);
    };
    return { request, resolve: resolveTo(PUBLIC) };
  }

  it('tells public addresses from private, loopback, link-local and reserved ones', () => {
    for (const a of ['93.184.215.14', '8.8.8.8', '2606:4700::1111'])
      assert.ok(isPublicAddress(a), a);
    for (const a of [
      '127.0.0.1',
      '10.1.2.3',
      '172.20.0.1',
      '192.168.1.1',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
      '224.0.0.1',
      '::1',
      '::',
      'fe80::1',
      'fd00::1',
      '::ffff:7f00:1',
      // Review of #88: IPv4-compatible, 6to4, local NAT64, Teredo, site-local and the 6to4 relay anycast.
      '::7f00:1',
      '::127.0.0.1',
      '2002:7f00:1::1',
      '64:ff9b:1::1',
      '2001:0:4136:e378::1',
      'fec0::1',
      '192.88.99.1',
      'not-an-address',
    ])
      assert.equal(isPublicAddress(a), false, a);
  });

  it('refuses a link that is not https before any request', async () => {
    let asked = false;
    const request = (() => {
      asked = true;
      throw new Error('no request expected');
    }) as unknown as ImageFetchOptions['request'];
    const answer = await fetchPublicImage('http://images.example/a.png', { request });
    assert.deepEqual(answer, { ok: false, error: 'image.url: use an https: link' });
    assert.equal(asked, false);
  });

  it('refuses private and loopback address literals', async () => {
    for (const url of [
      'https://127.0.0.1/a.png',
      'https://[::1]/a.png',
      'https://169.254.169.254/latest',
      'https://10.0.0.8/a.png',
    ]) {
      const answer = await fetchPublicImage(url);
      assert.equal(answer.ok, false, url);
      assert.match(!answer.ok ? answer.error : '', /^image\.url: .* is not a public address$/, url);
    }
  });

  it('refuses a host name that resolves to a private address, before connecting', async () => {
    const answer = await fetchPublicImage('https://intranet.example/a.png', {
      resolve: resolveTo([{ address: '192.168.1.20', family: 4 }]),
    });
    assert.deepEqual(answer, {
      ok: false,
      error: 'image.url: intranet.example is not a public address',
    });
  });

  it('fetches the bytes from a public host', async () => {
    const options = await local((res) => res.end(Buffer.from('picture-bytes')));
    const answer = await fetchPublicImage('https://images.example/a.png', options);
    assert.deepEqual(answer, { ok: true, bytes: Buffer.from('picture-bytes') });
  });

  it('refuses an image over the limit, declared or streamed', async () => {
    const declared = await local((res) => {
      res.writeHead(200, { 'content-length': String(MAX_IMAGE_BYTES + 1) });
      res.end();
    });
    const tooBig = { ok: false, error: `image: larger than ${MAX_IMAGE_BYTES} bytes` };
    assert.deepEqual(await fetchPublicImage('https://images.example/big.png', declared), tooBig);
    await new Promise((done) => server!.close(done));
    const streamed = await local((res) => {
      res.writeHead(200);
      res.end(Buffer.alloc(MAX_IMAGE_BYTES + 1));
    });
    assert.deepEqual(await fetchPublicImage('https://images.example/big.png', streamed), tooBig);
  });

  it('gives up after its timeout', async () => {
    const options = await local(() => {});
    const answer = await fetchPublicImage('https://images.example/slow.png', {
      ...options,
      timeoutMs: 100,
    });
    assert.deepEqual(answer, { ok: false, error: 'image.url: the fetch timed out' });
  });

  it('follows an https redirect but refuses one to http or to a private address', async () => {
    const options = await local((res, path) => {
      if (path === '/moved') res.writeHead(302, { location: '/a.png' }).end();
      else if (path === '/to-http')
        res.writeHead(302, { location: 'http://images.example/a.png' }).end();
      else if (path === '/to-private')
        res.writeHead(302, { location: 'https://127.0.0.1/a.png' }).end();
      else res.end('picture-bytes');
    });
    assert.deepEqual(await fetchPublicImage('https://images.example/moved', options), {
      ok: true,
      bytes: Buffer.from('picture-bytes'),
    });
    assert.deepEqual(await fetchPublicImage('https://images.example/to-http', options), {
      ok: false,
      error: 'image.url: use an https: link',
    });
    assert.deepEqual(await fetchPublicImage('https://images.example/to-private', options), {
      ok: false,
      error: 'image.url: 127.0.0.1 is not a public address',
    });
  });

  it('names the status of a link that does not answer 200', async () => {
    const options = await local((res) => res.writeHead(404).end());
    assert.deepEqual(await fetchPublicImage('https://images.example/gone.png', options), {
      ok: false,
      error: 'image.url: the link answered 404',
    });
  });
});
