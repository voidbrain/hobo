import { strict as assert } from 'node:assert';
import { generateKeyPairSync } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { startServer } from './app.ts';
import { nightlyCopy, type CopyConfig } from './nightly-copy.ts';
import { sealBackup } from './seal.ts';

const publicKey = generateKeyPairSync('x25519')
  .publicKey.export({ format: 'der', type: 'spki' })
  .toString('base64');

describe('the nightly encrypted copy in iCloud Drive (F-019-T04)', () => {
  let root: string;
  let icloud: string;
  let config: CopyConfig;
  let now: Date;
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 0);
  const copies = () => readdirSync(config.copyDir).filter((n) => n.startsWith('hobo-backup-'));

  const data = (dir: string, place: string) => {
    mkdirSync(dir, { recursive: true });
    const db = new DatabaseSync(join(dir, 'hobo.sqlite'));
    db.exec(`CREATE TABLE places (name TEXT); INSERT INTO places VALUES ('${place}')`);
    db.close();
  };

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'hobo-nightly-'));
    icloud = join(root, 'com~apple~CloudDocs');
    mkdirSync(join(icloud, 'NERV-backups'), { recursive: true });
    config = {
      dataDir: join(root, 'data'),
      workDir: join(root, 'copying'),
      copyDir: join(icloud, 'NERV-backups/hobo'),
      publicKey,
    };
    data(config.dataDir, 'Invented Ridge');
    now = at(10, 12);
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));
  const service = () => nightlyCopy(config, () => now);

  it('makes one copy a night, at the first chance after 03:30, encrypted and nothing else', async () => {
    const copy = service();
    await copy.tick();
    assert.equal(copies().length, 1);
    assert.ok(!readFileSync(join(config.copyDir, copies()[0]!)).includes('Invented Ridge'));
    assert.ok(!existsSync(config.workDir), 'no plain copy stays');
    now = at(11, 3);
    await copy.tick();
    assert.equal(copies().length, 1, 'not yet');
    now = at(11, 4);
    await copy.tick();
    await copy.tick();
    assert.equal(copies().length, 2);
    assert.deepEqual(await copy.status(), { lastCopy: now.toISOString(), warning: null });
  });

  it('prunes only its own copies, to seven, and none because this Mac is new', async () => {
    mkdirSync(config.copyDir);
    const others = ['notes.txt', 'nerv-2026-12-01.sqlite.nbk', 'hobo-backup-notes.txt'];
    for (const name of others) writeFileSync(join(config.copyDir, name), 'not ours');
    const old = 'hobo-backup-2026-12-01T03-30-00-000Z.sqlite.nbk';
    writeFileSync(join(config.copyDir, old), 'the only good copy');
    await service().tick();
    assert.ok(readdirSync(config.copyDir).includes(old));
    const copy = service();
    for (let day = 11; day < 19; day++) {
      now = at(day, 4);
      await copy.tick();
    }
    const all = readdirSync(config.copyDir);
    for (const name of others) assert.ok(all.includes(name), name);
    assert.equal(all.filter((n) => /^hobo-backup-2026.*nbk$/.test(n)).length, 7);
  });

  it('clears what a killed run left, and keeps plain data private while it works', async () => {
    mkdirSync(config.workDir, { mode: 0o755 });
    writeFileSync(join(config.workDir, 'plain.sqlite'), 'Invented Ridge');
    mkdirSync(config.copyDir);
    writeFileSync(join(config.copyDir, '.partial-hobo-1'), 'half');
    const copy = service();
    assert.ok(!existsSync(config.workDir), 'cleared at the start');
    await copy.tick();
    assert.ok(!existsSync(join(config.copyDir, '.partial-hobo-1')));
  });

  it('says plainly why there is no copy', async () => {
    const warning = async (change: Partial<CopyConfig>) => {
      const copy = nightlyCopy({ ...config, ...change }, () => now);
      await copy.tick();
      return (await copy.status()).warning ?? '';
    };
    assert.match(
      await warning({ publicKey: null }),
      /no copy outside this Mac.*backup key is not set/i,
    );
    assert.match(await warning({ publicKey: 'wrong' }), /not a backup public key/);
    rmSync(join(icloud, 'NERV-backups'), { recursive: true });
    assert.match(await warning({}), /folder .*NERV-backups.* is missing/);
    assert.ok(!existsSync(join(icloud, 'NERV-backups')), 'never made in its place');
    rmSync(icloud, { recursive: true });
    assert.match(await warning({}), /iCloud Drive is off/);
  });

  it('warns once the last copy is older than two days, with the reason', async () => {
    const copy = service();
    await copy.tick();
    rmSync(join(config.dataDir, 'hobo.sqlite'));
    now = at(12, 11);
    await copy.tick();
    assert.equal((await copy.status()).warning, null);
    now = at(12, 13);
    assert.match(
      (await copy.status()).warning!,
      /last copy outside this Mac is of 2026-12-10.*no database/,
    );
    data(config.dataDir, 'Invented Ridge');
    await copy.tick();
    assert.equal((await copy.status()).warning, null);
  });

  it('refuses more than NERV can open, with nothing written', async () => {
    const backup = join(root, 'big');
    data(backup, 'Invented Ridge');
    assert.throws(() => sealBackup(backup, join(root, 'out'), publicKey, 1000), /larger than 2 GB/);
    assert.ok(!existsSync(join(root, 'out')) || !readdirSync(join(root, 'out')).length);
  });

  it('keeps the plain database it encrypts readable only by the owner', async () => {
    const backup = join(root, 'one');
    data(backup, 'Invented Ridge');
    chmodSync(backup, 0o700);
    sealBackup(backup, join(root, 'out'), publicKey);
    assert.deepEqual(readdirSync(backup), ['hobo.sqlite']);
    assert.equal(statSync(join(root, 'out')).mode & 0o777, 0o700);
  });

  it('the service copies when it starts and answers how it stands; a development server does not', async () => {
    const server = await startServer({
      host: '127.0.0.1',
      port: 0,
      dataDir: join(root, 'live'),
      copy: { ...config, dataDir: join(root, 'live') },
    });
    try {
      const status = (await (await fetch(`${server.url}/api/backup`)).json()) as {
        lastCopy: string;
        warning: null;
      };
      assert.ok(Date.now() - Date.parse(status.lastCopy) < 60_000);
      assert.equal(status.warning, null);
    } finally {
      await server.close();
    }
    const dev = await startServer({ host: '127.0.0.1', port: 0, dataDir: join(root, 'dev') });
    try {
      assert.equal(await (await fetch(`${dev.url}/api/backup`)).json(), null);
    } finally {
      await dev.close();
    }
  });
});
