import { strict as assert } from 'node:assert';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { deflateSync } from 'node:zlib';
import type { Place } from '../src/app/core/place.ts';
import type { Trip } from '../src/app/core/trip.ts';
import { startServer } from './app.ts';
import { createBackup, restoreBackup } from './backup.ts';

// Invented places and a synthetic 1x1 PNG only.
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) {
    c ^= byte;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function tinyPng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.from([0, 0x30, 0x60, 0x90]))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

describe('backup and restore', () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'hobo-backup-'));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  async function read(dataDir: string, fill: boolean) {
    const server = await startServer({ host: '127.0.0.1', port: 0, dataDir });
    const get = async <T>(path: string) => (await (await fetch(server.url + path)).json()) as T;
    try {
      if (fill) {
        const post = (path: string, body: unknown) =>
          fetch(server.url + path, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
          });
        const place = (await (await post('/api/places', { name: 'Lantern Hill' })).json()) as Place;
        await post('/api/places', { name: 'Old Mill Museum' });
        await post('/api/trips', {
          name: 'Ridge Weekend',
          startDate: '2026-09-05',
          endDate: '2026-09-06',
        });
        const up = await fetch(`${server.url}/api/places/${place.id}/images`, {
          method: 'POST',
          headers: { 'content-type': 'image/png' },
          body: new Uint8Array(tinyPng()),
        });
        assert.equal(up.status, 201);
      }
      const places = await get<Place[]>('/api/places');
      const images: Record<string, number[]> = {};
      for (const p of places) {
        for (const name of p.images) {
          const res = await fetch(`${server.url}/api/places/${p.id}/images/${name}`);
          assert.equal(res.status, 200);
          images[name] = [...Buffer.from(await res.arrayBuffer())];
        }
      }
      return { places, trips: await get<Trip[]>('/api/trips'), images };
    } finally {
      await server.close();
    }
  }

  it('restores places, trips and images into a clean folder and serves them', async () => {
    const dataDir = join(root, 'data');
    const before = await read(dataDir, true);
    assert.equal(before.places.length, 2);
    assert.equal(before.trips.length, 1);
    assert.equal(Object.keys(before.images).length, 1);

    const backup = createBackup(dataDir, join(root, 'backups'));
    const restored = join(root, 'restored');
    restoreBackup(backup, restored);

    assert.deepEqual(await read(restored, false), before);
    assert.throws(() => restoreBackup(backup, restored), /clean folder/);
  });

  it('keeps only the newest backups', async () => {
    const dataDir = join(root, 'data');
    await read(dataDir, false);
    const backups = join(root, 'backups');
    for (let i = 0; i < 4; i++) {
      createBackup(dataDir, backups, 2, () => new Date(Date.UTC(2026, 0, 1 + i)));
    }
    assert.deepEqual(readdirSync(backups), [
      'hobo-backup-2026-01-03T00-00-00-000Z',
      'hobo-backup-2026-01-04T00-00-00-000Z',
    ]);
    assert.ok(readFileSync(join(backups, readdirSync(backups)[0]!, 'hobo.sqlite')).length > 0);
  });

  /** Another program that keeps the database to itself for `ms`, and writes one place before it lets go. */
  async function lockedFor(ms: number, dataDir: string) {
    const other = spawn(
      process.execPath,
      [
        '-e',
        `const db = new (require('node:sqlite').DatabaseSync)(process.argv[1]);
         db.exec('PRAGMA locking_mode = EXCLUSIVE; CREATE TABLE last_change (n INTEGER)');
         console.log('locked');
         setTimeout(() => { db.exec('INSERT INTO last_change VALUES (7)'); db.close(); }, ${ms});`,
        join(dataDir, 'hobo.sqlite'),
      ],
      { stdio: ['ignore', 'pipe', 'inherit'] },
    );
    await once(other.stdout, 'data');
    return other;
  }

  it('waits for a database another program holds for a moment, and has its last change (B-018)', async () => {
    const dataDir = join(root, 'data');
    await read(dataDir, false);
    const other = await lockedFor(500, dataDir);
    const ended = once(other, 'exit');
    const backup = createBackup(dataDir, join(root, 'backups'));
    await ended;
    const db = new DatabaseSync(join(backup, 'hobo.sqlite'), { readOnly: true });
    try {
      assert.equal(db.prepare('SELECT n FROM last_change').get()?.['n'], 7);
    } finally {
      db.close();
    }
  });

  it('says so when the database stays locked, and leaves no backup (B-018)', async () => {
    const dataDir = join(root, 'data');
    await read(dataDir, false);
    const other = await lockedFor(60_000, dataDir);
    const ended = once(other, 'exit');
    const backups = join(root, 'backups');
    try {
      assert.throws(
        () => createBackup(dataDir, backups, 1, undefined, 200),
        /another program keeps .*hobo\.sqlite locked.*no backup was made/i,
      );
    } finally {
      other.kill();
      await ended;
    }
    assert.deepEqual(readdirSync(backups), []);
  });

  it('a failed backup leaves no folder, so retention keeps the good ones', async () => {
    const dataDir = join(root, 'data');
    await read(dataDir, false);
    const backups = join(root, 'backups');
    createBackup(dataDir, backups, 1, () => new Date(Date.UTC(2026, 0, 1)));
    mkdirSync(join(dataDir, 'images'), { recursive: true });
    writeFileSync(join(dataDir, 'images', 'locked.png'), 'x');
    chmodSync(join(dataDir, 'images', 'locked.png'), 0o000);
    try {
      assert.throws(() => createBackup(dataDir, backups, 1, () => new Date(Date.UTC(2026, 0, 2))));
    } finally {
      chmodSync(join(dataDir, 'images', 'locked.png'), 0o600);
    }
    assert.deepEqual(readdirSync(backups), ['hobo-backup-2026-01-01T00-00-00-000Z']);
  });

  it('restores only into a missing or empty folder', async () => {
    const dataDir = join(root, 'data');
    await read(dataDir, false);
    const backup = createBackup(dataDir, join(root, 'backups'));
    const used = join(root, 'used');
    mkdirSync(used);
    writeFileSync(join(used, 'hobo.sqlite-wal'), 'stale');
    assert.throws(() => restoreBackup(backup, used), /not empty/);
  });

  it('the command refuses arguments it does not understand', () => {
    const cli = join(import.meta.dirname, 'backup-cli.ts');
    for (const args of [
      ['restore', 'only-one'],
      ['--keep=3', 'dir'],
      ['a', 'b'],
    ]) {
      const run = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: 'utf8' });
      assert.equal(run.status, 2, args.join(' '));
      assert.deepEqual(readdirSync(root), []);
    }
  });

  it('refuses a missing database and a bad keep', () => {
    assert.throws(() => createBackup(join(root, 'none'), join(root, 'b')), /no database/);
    assert.throws(() => createBackup(root, join(root, 'b'), 0), /keep/);
  });
});
