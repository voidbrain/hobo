import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { Worker } from 'node:worker_threads';
import { validateNewPlace } from '../src/app/core/place.ts';
import { openPlaceStore } from './store.ts';

// Invented places only: no real names, addresses or coordinates of the owner.
const newPlace = (input: unknown) => {
  const result = validateNewPlace(input);
  assert.ok(result.ok);
  return result.value;
};

describe('place store', () => {
  let dir: string;
  beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'hobo-store-'))));
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('creates, reads, updates and deletes a place', () => {
    let tick = 0;
    const store = openPlaceStore(
      join(dir, 'hobo.sqlite'),
      () => `2026-01-01T00:00:0${tick++}.000Z`,
    );
    const created = store.create(newPlace({ name: 'Lantern Hill' }));
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.name, 'Lantern Hill');
    assert.equal(created.createdAt, '2026-01-01T00:00:00.000Z');
    assert.deepEqual(store.get(created.id), created);

    const updated = store.update(created.id, {
      category: 'Viewpoint',
      tags: ['sunset'],
      location: { lat: 10.5, lng: 20.25 },
      timeSpent: '2h',
      images: ['hill-1.jpg'],
    });
    assert.ok(updated);
    assert.equal(updated.name, 'Lantern Hill');
    assert.deepEqual(updated.location, { lat: 10.5, lng: 20.25 });
    assert.deepEqual(updated.tags, ['sunset']);
    assert.deepEqual(updated.images, ['hill-1.jpg']);
    assert.equal(updated.timeSpent, '2h');
    assert.equal(updated.createdAt, created.createdAt);
    assert.equal(updated.updatedAt, '2026-01-01T00:00:01.000Z');
    assert.deepEqual(store.get(created.id), updated);

    assert.equal(store.update(created.id, { location: null })?.location, null);
    assert.equal(store.remove(created.id), true);
    assert.equal(store.get(created.id), undefined);
    assert.equal(store.remove(created.id), false);
    assert.equal(store.update(created.id, { notes: 'gone' }), undefined);
    store.close();
  });

  it('waits for a database that another program keeps to itself for a moment (B-031)', async () => {
    const file = join(dir, 'hobo.sqlite');
    // Opening is synchronous, so the other program is a thread.
    const other = new Worker(
      `const { DatabaseSync } = require('node:sqlite');
       const { parentPort, workerData } = require('node:worker_threads');
       const db = new DatabaseSync(workerData);
       db.exec('BEGIN EXCLUSIVE');
       parentPort.postMessage('busy');
       Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300);
       db.close();`,
      { eval: true, workerData: file },
    );
    const ended = once(other, 'exit');
    await once(other, 'message');
    const store = openPlaceStore(file);
    assert.deepEqual(store.list(), []);
    store.close();
    await ended;
  });

  it('lists places in the order they were added', () => {
    const store = openPlaceStore(join(dir, 'hobo.sqlite'));
    for (const name of ['Old Mill Museum', 'Lantern Hill', 'Quiet Bay'])
      store.create(newPlace({ name }));
    assert.deepEqual(
      store.list().map((p) => p.name),
      ['Old Mill Museum', 'Lantern Hill', 'Quiet Bay'],
    );
    store.close();
  });

  it('keeps places after the store is closed and opened again', () => {
    const file = join(dir, 'hobo.sqlite');
    const first = openPlaceStore(file);
    const place = first.create(
      newPlace({ name: 'Quiet Bay', tags: ['swim'], timeSpent: 'full-day' }),
    );
    first.close();
    const second = openPlaceStore(file);
    assert.deepEqual(second.list(), [place]);
    second.close();
  });

  it('moves the days of a trip saved before variants into its first variant (F-006-T01)', () => {
    const file = join(dir, 'hobo.sqlite');
    openPlaceStore(file).close();
    // Put the schema back as it was at version 3 (no private notes, F-008-T07), with one invented trip.
    const old = new DatabaseSync(file);
    old.exec(`ALTER TABLE places DROP COLUMN private_notes;
    DROP TABLE image_attributions;
    DROP TABLE write_requests;
    DROP TABLE shares;
    DROP TABLE trips;
    CREATE TABLE trips (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, start_date TEXT NOT NULL, end_date TEXT NOT NULL,
      from_point TEXT, to_point TEXT, days TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    ) STRICT`);
    const days = [{ date: '2026-09-01', stops: ['p-1'] }];
    old
      .prepare('INSERT INTO trips VALUES (?, ?, ?, ?, NULL, NULL, ?, ?, ?)')
      .run('t-1', 'Old Loop', '2026-09-01', '2026-09-01', JSON.stringify(days), 'then', 'then');
    old.exec('PRAGMA user_version = 3');
    old.close();

    const store = openPlaceStore(file);
    const trip = store.getTrip('t-1')!;
    assert.equal(trip.variants.length, 1);
    assert.equal(trip.variants[0]!.name, 'Plan 1');
    assert.equal(trip.activeVariantId, trip.variants[0]!.id);
    assert.deepEqual(trip.days, days);
    assert.deepEqual(trip.variants[0]!.days, days);
    store.close();
  });
});
