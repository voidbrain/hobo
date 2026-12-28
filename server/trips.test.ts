import { strict as assert } from 'node:assert';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { Place } from '../src/app/core/place.ts';
import type { HoboSettings, Trip } from '../src/app/core/trip.ts';
import { startServer, type RunningServer } from './app.ts';

// Invented places, home and trips only: no real names, addresses or coordinates of the owner.
describe('trips and settings API (F-003-T01)', () => {
  let dataDir: string;
  let server: RunningServer;
  const call = (path: string, init: RequestInit = {}) =>
    fetch(server.url + path, {
      ...init,
      headers: init.body ? { 'content-type': 'application/json', ...init.headers } : init.headers,
    });

  beforeEach(async () => {
    dataDir = join(mkdtempSync(join(tmpdir(), 'hobo-trips-')), 'data');
    server = await startServer({ host: '127.0.0.1', port: 0, dataDir });
  });
  afterEach(async () => {
    await server.close();
    rmSync(join(dataDir, '..'), { recursive: true, force: true });
  });

  it('stores home in settings and defaults trip from/to to home unless overridden', async () => {
    assert.deepEqual(await (await call('/api/settings')).json(), { home: null });

    const setRes = await call('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        home: { name: 'Harbour Base', location: { lat: -33.86, lng: 151.21 } },
      }),
    });
    assert.equal(setRes.status, 200);
    const settings = (await setRes.json()) as HoboSettings;
    assert.deepEqual(settings.home, {
      name: 'Harbour Base',
      location: { lat: -33.86, lng: 151.21 },
      placeId: null,
    });

    const createdRes = await call('/api/trips', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Ridge Weekend',
        startDate: '2026-09-05',
        endDate: '2026-09-06',
      }),
    });
    assert.equal(createdRes.status, 201);
    const trip = (await createdRes.json()) as Trip;
    assert.equal(createdRes.headers.get('location'), `/api/trips/${trip.id}`);
    assert.deepEqual(trip.from, settings.home);
    assert.deepEqual(trip.to, settings.home);
    assert.deepEqual(trip.days, [
      { date: '2026-09-05', stops: [] },
      { date: '2026-09-06', stops: [] },
    ]);

    const customRes = await call('/api/trips', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Ferry Crossing',
        startDate: '2026-09-10',
        endDate: '2026-09-10',
        from: { name: 'North Wharf', location: { lat: -33.8, lng: 151.2 } },
        to: null,
      }),
    });
    assert.equal(customRes.status, 201);
    const custom = (await customRes.json()) as Trip;
    assert.equal(custom.from?.name, 'North Wharf');
    assert.equal(custom.to, null);
  });

  it('refuses place deletion when trips use it and preserves stops across restarts', async () => {
    const p1 = (await (
      await call('/api/places', { method: 'POST', body: JSON.stringify({ name: 'Lantern Hill' }) })
    ).json()) as Place;
    const p2 = (await (
      await call('/api/places', { method: 'POST', body: JSON.stringify({ name: 'Quiet Bay' }) })
    ).json()) as Place;

    const badRef = await call('/api/trips', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Bad Stop',
        startDate: '2026-10-01',
        endDate: '2026-10-01',
        days: [{ date: '2026-10-01', stops: ['missing-place'] }],
      }),
    });
    assert.equal(badRef.status, 400);

    const created = (await (
      await call('/api/trips', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Bay Trail',
          startDate: '2026-10-01',
          endDate: '2026-10-02',
          days: [
            { date: '2026-10-01', stops: [p1.id, p2.id] },
            { date: '2026-10-02', stops: [] },
          ],
        }),
      })
    ).json()) as Trip;

    const second = (await (
      await call('/api/trips', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Hill Loop',
          startDate: '2026-10-03',
          endDate: '2026-10-03',
          days: [{ date: '2026-10-03', stops: [p1.id] }],
        }),
      })
    ).json()) as Trip;

    const patchedRes = await call(`/api/trips/${created.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ endDate: '2026-10-03' }),
    });
    assert.equal(patchedRes.status, 200);
    const patched = (await patchedRes.json()) as Trip;
    assert.deepEqual(patched.days, [
      { date: '2026-10-01', stops: [p1.id, p2.id] },
      { date: '2026-10-02', stops: [] },
      { date: '2026-10-03', stops: [] },
    ]);

    const deleteResponse = await call(`/api/places/${p1.id}`, { method: 'DELETE' });
    assert.equal(deleteResponse.status, 409);
    assert.deepEqual(await deleteResponse.json(), {
      errors: ['Cannot delete Lantern Hill because it is used in trips: Bay Trail, Hill Loop.'],
    });
    assert.equal((await call(`/api/places/${p1.id}`)).status, 200);
    const afterPlaceDelete = (await (await call(`/api/trips/${created.id}`)).json()) as Trip;
    assert.deepEqual(afterPlaceDelete.days[0]?.stops, [p1.id, p2.id]);
    const afterSecondTrip = (await (await call(`/api/trips/${second.id}`)).json()) as Trip;
    assert.deepEqual(afterSecondTrip.days[0]?.stops, [p1.id]);

    // Restart persistence
    await server.close();
    server = await startServer({ host: '127.0.0.1', port: 0, dataDir });
    const listed = (await (await call('/api/trips')).json()) as Trip[];
    assert.deepEqual(listed, [afterPlaceDelete, afterSecondTrip]);

    assert.equal((await call(`/api/places/${p2.id}`, { method: 'DELETE' })).status, 409);
    const unused = (await (
      await call('/api/places', {
        method: 'POST',
        body: JSON.stringify({ name: 'Unused Cove' }),
      })
    ).json()) as Place;
    assert.equal((await call(`/api/places/${unused.id}`, { method: 'DELETE' })).status, 204);

    // Malformed URI & delete lifecycle
    assert.equal((await call('/api/trips/%E0')).status, 404);
    assert.equal((await call(`/api/trips/${created.id}`, { method: 'DELETE' })).status, 204);
    assert.equal((await call(`/api/trips/${created.id}`)).status, 404);
  });
  it('answers API errors with 400, 404 and 405 and a list of errors', async () => {
    const post = (body: unknown) =>
      call('/api/trips', { method: 'POST', body: JSON.stringify(body) });
    const errorsOf = async (res: Response) => ((await res.json()) as { errors: string[] }).errors;

    const reversed = await post({
      name: 'Back Again',
      startDate: '2026-05-02',
      endDate: '2026-05-01',
    });
    assert.equal(reversed.status, 400);
    assert.deepEqual(await errorsOf(reversed), ['endDate must not be before startDate']);
    assert.equal(
      (await post({ name: 'Leap', startDate: '2026-02-29', endDate: '2026-03-01' })).status,
      400,
    );
    assert.equal(
      (await post({ name: 'Long', startDate: '2026-01-01', endDate: '2027-01-02' })).status,
      400,
    );
    assert.equal((await post({ startDate: '2026-05-01', endDate: '2026-05-01' })).status, 400);
    assert.equal(
      (await post({ name: 'Extra', startDate: '2026-05-01', endDate: '2026-05-01', colour: 'red' }))
        .status,
      400,
    );
    assert.equal(
      (
        await post({
          name: 'Ghost Start',
          startDate: '2026-05-01',
          endDate: '2026-05-01',
          from: { name: 'Nowhere', placeId: 'missing-place' },
        })
      ).status,
      400,
    );
    const badHome = await call('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify({ home: { name: 'Base', placeId: 'missing-place' } }),
    });
    assert.equal(badHome.status, 400);
    assert.deepEqual(await errorsOf(badHome), ['unknown place id missing-place']);

    const trip = (await (
      await post({ name: 'One Day', startDate: '2026-05-01', endDate: '2026-05-01' })
    ).json()) as Trip;
    assert.equal(trip.from, null, 'with no home set, from and to stay empty');
    assert.deepEqual(trip.days, [{ date: '2026-05-01', stops: [] }]);
    const badPatch = await call(`/api/trips/${trip.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ startDate: '2026-05-02' }),
    });
    assert.equal(badPatch.status, 400);
    assert.equal(
      (await call('/api/trips/no-such-trip', { method: 'PATCH', body: '{}' })).status,
      404,
    );
    assert.equal((await call('/api/trips/no-such-trip', { method: 'DELETE' })).status, 404);
    assert.equal((await call('/api/trips', { method: 'PUT', body: '{}' })).status, 405);
    assert.equal((await call('/api/settings', { method: 'POST', body: '{}' })).status, 405);
  });

  it('counts calendar days independently of the server time zone, across a daylight-saving change', async () => {
    const previous = process.env['TZ'];
    process.env['TZ'] = 'Europe/Rome';
    try {
      const res = await call('/api/trips', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Clock Change',
          startDate: '2026-03-28',
          endDate: '2026-03-30',
        }),
      });
      assert.equal(res.status, 201);
      const trip = (await res.json()) as Trip;
      assert.deepEqual(
        trip.days.map((d) => d.date),
        ['2026-03-28', '2026-03-29', '2026-03-30'],
      );
    } finally {
      if (previous === undefined) delete process.env['TZ'];
      else process.env['TZ'] = previous;
    }
  });

  it('refuses deletion when a place is used as home and a trip endpoint', async () => {
    const base = (await (
      await call('/api/places', {
        method: 'POST',
        body: JSON.stringify({ name: 'Cedar Lodge', location: { lat: 10, lng: 20 } }),
      })
    ).json()) as Place;
    const endpoint = { name: 'Cedar Lodge', location: { lat: 10, lng: 20 }, placeId: base.id };
    await call('/api/settings', { method: 'PATCH', body: JSON.stringify({ home: endpoint }) });
    const trip = (await (
      await call('/api/trips', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Lodge Loop',
          startDate: '2026-06-01',
          endDate: '2026-06-01',
        }),
      })
    ).json()) as Trip;
    assert.deepEqual(trip.from, endpoint);

    // The refusal also protects trip endpoints, so deletion cannot silently detach them.
    const deletion = await call(`/api/places/${base.id}`, { method: 'DELETE' });
    assert.equal(deletion.status, 409);
    assert.deepEqual(await deletion.json(), {
      errors: ['Cannot delete Cedar Lodge because it is used in trip: Lodge Loop.'],
    });
    assert.deepEqual(((await (await call('/api/settings')).json()) as HoboSettings).home, endpoint);
    const after = (await (await call(`/api/trips/${trip.id}`)).json()) as Trip;
    assert.deepEqual([after.from, after.to], [endpoint, endpoint]);
  });

  it('keeps the last location of a moved home place when it is deleted (B-007)', async () => {
    const json = (method: string, body: unknown) => ({ method, body: JSON.stringify(body) });
    const base = (await (
      await call(
        '/api/places',
        json('POST', { name: 'Cedar Lodge', location: { lat: 10, lng: 20 } }),
      )
    ).json()) as Place;
    const home = { name: 'Cedar Lodge', location: base.location, placeId: base.id };
    await call('/api/settings', json('PATCH', { home }));
    await call(`/api/places/${base.id}`, json('PATCH', { location: { lat: 11, lng: 21 } }));
    assert.equal((await call(`/api/places/${base.id}`, { method: 'DELETE' })).status, 204);
    assert.deepEqual(((await (await call('/api/settings')).json()) as HoboSettings).home, {
      name: 'Cedar Lodge',
      location: { lat: 11, lng: 21 },
      placeId: null,
    });
  });

  describe('variants (F-006-T01)', () => {
    const errorsOf = async (res: Response) => ((await res.json()) as { errors: string[] }).errors;
    const json = (method: string, body: unknown) => ({ method, body: JSON.stringify(body) });

    const createTrip = async (stops: string[] = []) =>
      (await (
        await call('/api/trips', {
          method: 'POST',
          body: JSON.stringify({
            name: 'Dune Circuit',
            startDate: '2026-08-01',
            endDate: '2026-08-02',
            days: [
              { date: '2026-08-01', stops },
              { date: '2026-08-02', stops: [] },
            ],
          }),
        })
      ).json()) as Trip;

    it('gives a new trip one active variant holding its days', async () => {
      const trip = await createTrip();
      assert.equal(trip.variants.length, 1);
      assert.equal(trip.variants[0]!.name, 'Plan 1');
      assert.equal(trip.activeVariantId, trip.variants[0]!.id);
      assert.deepEqual(trip.variants[0]!.days, trip.days);
    });

    it('two duplicates sent at once both land, and an empty update is refused', async () => {
      const trip = await createTrip();
      const base = `/api/trips/${trip.id}/variants`;
      const first = trip.variants[0]!.id;
      const [a, b] = await Promise.all([
        call(base, json('POST', { from: first, name: 'Copy A' })),
        call(base, json('POST', { from: first, name: 'Copy B' })),
      ]);
      assert.deepEqual([a.status, b.status], [201, 201]);
      const stored = (await (await call(`/api/trips/${trip.id}`)).json()) as Trip;
      assert.deepEqual(stored.variants.map((v) => v.name).sort(), ['Copy A', 'Copy B', 'Plan 1']);
      assert.equal((await call(`${base}/${first}`, json('PATCH', {}))).status, 400);
    });

    it('moves the stops of every plan with the start, all or nothing (F-042-T03)', async () => {
      const place = (await (
        await call('/api/places', { method: 'POST', body: JSON.stringify({ name: 'Salt Flat' }) })
      ).json()) as Place;
      const { id } = await createTrip([place.id]);
      const path = `/api/trips/${id}`;
      const [first] = ((await (await call(path)).json()) as Trip).variants;
      await call(`${path}/variants`, json('POST', { from: first!.id }));
      const before = (await (await call(path)).json()) as Trip;
      const dates = { startDate: '2026-09-10', endDate: '2026-09-12' };

      // Refused for its version or for one bad field: no plan and no date has changed.
      const stale = json('PATCH', dates);
      const refused = await call(path, {
        ...stale,
        headers: { ...stale.headers, 'if-match': '"2020-01-01T00:00:00.000Z"' },
      });
      assert.equal(refused.status, 412);
      assert.equal((await call(path, json('PATCH', { ...dates, name: '' }))).status, 400);
      assert.deepEqual(await (await call(path)).json(), before);

      const moved = (await (await call(path, json('PATCH', dates))).json()) as Trip;
      const days = [
        { date: '2026-09-10', stops: [place.id] },
        { date: '2026-09-11', stops: [] },
        { date: '2026-09-12', stops: [] },
      ];
      assert.deepEqual(moved.days, days);
      assert.deepEqual(
        moved.variants.map((v) => v.days),
        [days, days],
      );
      // The same request again moves nothing more.
      const again = (await (await call(path, json('PATCH', dates))).json()) as Trip;
      assert.deepEqual(again.variants, moved.variants);
    });

    it('duplicates, renames, activates and deletes variants, and keeps them across a restart', async () => {
      const place = (await (
        await call('/api/places', { method: 'POST', body: JSON.stringify({ name: 'Salt Flat' }) })
      ).json()) as Place;
      const trip = await createTrip([place.id]);
      const base = `/api/trips/${trip.id}/variants`;
      const first = trip.variants[0]!.id;

      const dupRes = await call(base, json('POST', { from: first }));
      assert.equal(dupRes.status, 201);
      const duplicated = (await dupRes.json()) as Trip;
      assert.deepEqual(
        duplicated.variants.map((v) => v.name),
        ['Plan 1', 'Plan 1 copy'],
      );
      const copy = duplicated.variants[1]!;
      assert.equal(dupRes.headers.get('location'), `${base}/${copy.id}`);
      assert.deepEqual(copy.days, duplicated.variants[0]!.days);
      assert.equal(duplicated.activeVariantId, first, 'a copy does not become active');

      const renamed = (await (
        await call(`${base}/${copy.id}`, json('PATCH', { name: ' Wet weather ', active: true }))
      ).json()) as Trip;
      assert.equal(renamed.variants[1]!.name, 'Wet weather');
      assert.equal(renamed.activeVariantId, copy.id);

      // Edits land in the active variant only.
      const edited = (await (
        await call(`/api/trips/${trip.id}`, {
          ...json('PATCH', {
            days: [
              { date: '2026-08-01', stops: [] },
              { date: '2026-08-02', stops: [place.id] },
            ],
          }),
        })
      ).json()) as Trip;
      assert.deepEqual(edited.days[1]!.stops, [place.id]);
      assert.deepEqual(edited.variants[0]!.days[0]!.stops, [place.id]);
      assert.deepEqual(edited.variants[1]!.days[1]!.stops, [place.id]);

      // A date change reconciles every variant.
      const longer = (await (
        await call(`/api/trips/${trip.id}`, json('PATCH', { endDate: '2026-08-03' }))
      ).json()) as Trip;
      assert.deepEqual(
        longer.variants.map((v) => v.days.length),
        [3, 3],
      );

      await server.close();
      server = await startServer({ host: '127.0.0.1', port: 0, dataDir });
      assert.deepEqual(await (await call(`/api/trips/${trip.id}`)).json(), longer);

      // A place used only by a non-active variant still blocks deletion.
      await call(`${base}/${first}`, json('PATCH', { active: true }));
      await call(
        `/api/trips/${trip.id}`,
        json('PATCH', {
          days: [
            { date: '2026-08-01', stops: [] },
            { date: '2026-08-02', stops: [] },
            { date: '2026-08-03', stops: [] },
          ],
        }),
      );
      assert.equal((await call(`/api/places/${place.id}`, { method: 'DELETE' })).status, 409);

      const deleted = await call(`${base}/${first}`, { method: 'DELETE' });
      assert.equal(deleted.status, 200);
      const afterDelete = (await deleted.json()) as Trip;
      assert.deepEqual(
        afterDelete.variants.map((v) => v.id),
        [copy.id],
      );
      assert.equal(afterDelete.activeVariantId, copy.id);
      assert.deepEqual(afterDelete.days, afterDelete.variants[0]!.days);

      const last = await call(`${base}/${copy.id}`, { method: 'DELETE' });
      assert.equal(last.status, 409);
      assert.deepEqual(await errorsOf(last), ['a trip keeps at least one variant']);
    });

    it('answers invalid variant requests with 400, 404, 405 and 409', async () => {
      const trip = await createTrip();
      const base = `/api/trips/${trip.id}/variants`;
      const first = trip.variants[0]!.id;

      assert.equal((await call(base, json('POST', { from: 'nope' }))).status, 404);
      assert.equal((await call(base, json('POST', {}))).status, 400);
      assert.equal((await call(base, json('POST', { from: first, name: '  ' }))).status, 400);
      assert.equal((await call(base, json('POST', { from: first, colour: 'red' }))).status, 400);
      assert.equal((await call(base, json('POST', [first]))).status, 400);
      assert.equal((await call(base)).status, 405);
      assert.equal((await call(`${base}/${first}`)).status, 405);
      assert.equal((await call(`${base}/nope`, json('PATCH', { name: 'x' }))).status, 404);
      assert.equal((await call(`${base}/${first}`, json('PATCH', { active: false }))).status, 400);
      assert.equal((await call(`${base}/${first}`, json('PATCH', { name: 3 }))).status, 400);
      assert.equal((await call(`${base}/${first}`, json('PATCH', { days: [] }))).status, 400);
      assert.equal(
        (await call(`/api/trips/nope/variants`, json('POST', { from: first }))).status,
        404,
      );

      for (let i = 1; i < 20; i++) {
        assert.equal((await call(base, json('POST', { from: first }))).status, 201);
      }
      const over = await call(base, json('POST', { from: first }));
      assert.equal(over.status, 409);
      assert.deepEqual(await errorsOf(over), ['a trip holds at most 20 variants']);
    });
  });
});
