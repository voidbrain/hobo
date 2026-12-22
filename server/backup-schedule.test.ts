import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, it } from 'node:test';

// F-019-T02: the scheduled backup script and its launchd and systemd templates. Temporary folders
// stand in for the data folder, the local backups and the off-host destination.
const publicKey = generateKeyPairSync('x25519')
  .publicKey.export({ format: 'der', type: 'spki' })
  .toString('base64');
const schedule = join(import.meta.dirname, 'schedule');
const script = join(schedule, 'hobo-backup.sh');

describe('scheduled backup', () => {
  let root: string;
  let dataDir: string;
  let backupDir: string;
  let offHost: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'hobo-schedule-'));
    dataDir = join(root, 'data');
    backupDir = join(root, 'backups');
    offHost = join(root, 'off-host');
    mkdirSync(dataDir);
    mkdirSync(offHost);
    const db = new DatabaseSync(join(dataDir, 'hobo.sqlite'));
    db.exec("CREATE TABLE places (name TEXT); INSERT INTO places VALUES ('Invented Ridge')");
    db.close();
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  const run = (env: Record<string, string>) =>
    spawnSync('/bin/sh', [script], {
      env: {
        PATH: process.env['PATH']!,
        HOBO_DATA_DIR: dataDir,
        HOBO_BACKUP_PUBLIC_KEY: publicKey,
        ...env,
      },
      encoding: 'utf8',
    });
  const backups = (dir: string) =>
    readdirSync(dir)
      .filter((name) => name.startsWith('hobo-backup-'))
      .sort();

  it('keeps the newest backups locally and sends only their encrypted copies off-host', () => {
    const env = {
      HOBO_BACKUP_DIR: backupDir,
      HOBO_BACKUP_OFFHOST: `${offHost}/`,
      HOBO_BACKUP_KEEP: '2',
    };
    for (let i = 0; i < 3; i++) {
      const result = run(env);
      assert.equal(result.status, 0, result.stderr);
      if (i === 0) mkdirSync(join(backupDir, 'encrypted/.partial-hobo-backup-1'));
    }

    assert.equal(backups(backupDir).length, 2);
    assert.deepEqual(
      readdirSync(offHost).sort(),
      backups(backupDir).map((name) => `${name}.sqlite.nbk`),
      'encrypted files only, no partial one',
    );
    for (const name of readdirSync(offHost))
      assert.ok(!readFileSync(join(offHost, name)).includes('Invented Ridge'));
  });

  it('refuses to run without a public key, or when the destination folder is not there', () => {
    const env = { HOBO_BACKUP_DIR: backupDir, HOBO_BACKUP_OFFHOST: join(root, 'unplugged') };
    const missing = run(env);
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /unplugged is not there/);
    assert.ok(!existsSync(join(root, 'unplugged')));
    const open = run({ ...env, HOBO_BACKUP_OFFHOST: offHost, HOBO_BACKUP_PUBLIC_KEY: '' });
    assert.notEqual(open.status, 0);
    assert.match(open.stderr, /HOBO_BACKUP_PUBLIC_KEY/);
    assert.deepEqual(readdirSync(offHost), []);
  });

  it('refuses to run, and writes nothing, without an off-host destination', () => {
    const result = run({ HOBO_BACKUP_DIR: backupDir });

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /HOBO_BACKUP_OFFHOST/);
    assert.ok(!existsSync(backupDir));
  });

  it('templates run the script with placeholders, never a host path or a destination', () => {
    const templates = readdirSync(schedule).filter((name) => name.endsWith('.example'));
    assert.deepEqual(templates.sort(), [
      'hobo-backup.plist.example',
      'hobo-backup.service.example',
      'hobo-backup.timer.example',
    ]);
    for (const name of ['hobo-backup.plist.example', 'hobo-backup.service.example']) {
      const text = readFileSync(join(schedule, name), 'utf8');
      assert.match(text, /__HOBO_DIR__\/server\/schedule\/hobo-backup\.sh/, name);
      for (const variable of ['HOBO_BACKUP_DIR', 'HOBO_BACKUP_OFFHOST', 'HOBO_BACKUP_PUBLIC_KEY']) {
        assert.match(text, new RegExp(`${variable}.*__${variable}__`, 's'), name);
      }
    }
    for (const name of templates) {
      assert.doesNotMatch(readFileSync(join(schedule, name), 'utf8'), /\/Users\/|\/home\//, name);
    }
  });
});
