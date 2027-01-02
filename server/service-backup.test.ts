import { strict as assert } from 'node:assert';
import { generateKeyPairSync } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  installService,
  SERVICE_LABEL,
  servicePaths,
  serviceStatus,
  type ServiceOptions,
} from './service.ts';
import { setBackupKey } from './service-backup.ts';
import { serviceFixture, type FakeMac } from './service-fixture.ts';

const publicKey = generateKeyPairSync('x25519')
  .publicKey.export({ format: 'der', type: 'spki' })
  .toString('base64');

describe('the service and its nightly copy (F-019-T04)', () => {
  let dir: string;
  let mac: FakeMac;
  let options: ServiceOptions;

  beforeEach(async () => {
    ({ dir, mac, options } = await serviceFixture());
  });
  afterEach(() => {
    mac.child?.kill();
    rmSync(dir, { recursive: true, force: true });
  });

  const loads = () =>
    mac.calls.filter((call) => /launchctl boot/.test(call)).map((c) => c.split(' ')[1]);
  const placeCount = async () =>
    ((await (await fetch(`http://127.0.0.1:${options.port}/api/places`)).json()) as unknown[])
      .length;

  it('copies to iCloud Drive every night once the key is set, and says how that stands', async () => {
    const real = { ...options, label: SERVICE_LABEL };
    const cloud = join(options.home, 'Library/Mobile Documents/com~apple~CloudDocs');
    await installService(real);
    assert.match((await serviceStatus(real)).backup!.warning!, /backup key is not set/);
    await assert.rejects(setBackupKey(real, 'wrong'), /not a backup public key/);
    await setBackupKey(real, publicKey);
    assert.match((await serviceStatus(real)).backup!.warning!, /iCloud Drive is off/);
    mkdirSync(join(cloud, 'NERV-backups'), { recursive: true });
    await setBackupKey(real, publicKey);
    const { backup } = await serviceStatus(real);
    assert.equal(backup!.warning, null);
    const [folder, ...others] = readdirSync(join(cloud, 'NERV-backups/hobo'));
    assert.match(folder!, /^mac-[0-9a-f]{8}$/);
    assert.deepEqual(others, []);
    assert.equal(readdirSync(join(cloud, 'NERV-backups/hobo', folder!)).length, 1);
    assert.equal(statSync(servicePaths(real.home, real.label).config).mode & 0o777, 0o600);
    await installService(real);
    assert.equal((await serviceStatus(real)).backup!.warning, null, 'the key survives an update');
  });

  it('refuses the key while the installed version is older than the copies, and changes nothing', async () => {
    const real = { ...options, label: SERVICE_LABEL };
    await installService(real);
    const { plist, config } = servicePaths(real.home, real.label);
    // The agent file of a version from before F-019: that version stops at a setting it does not know.
    const old = readFileSync(plist, 'utf8').replace(
      /<key>HOBO_COPY_DIR<\/key><string>[^<]*<\/string>/,
      '',
    );
    writeFileSync(plist, old);
    const before = loads();
    await assert.rejects(setBackupKey(real, publicKey), /update first: npm run service -- install/);
    assert.ok(!existsSync(config) || !readFileSync(config, 'utf8').includes('backupPublicKey'));
    assert.deepEqual(loads(), before, 'neither stopped nor started');
    await installService(real);
    await setBackupKey(real, publicKey);
  });

  it('puts the settings back when Hobo does not answer with the new ones', async () => {
    const real = { ...options, label: SERVICE_LABEL };
    await installService(real);
    const { app, config } = servicePaths(real.home, real.label);
    const program = join(app, 'server/config.ts');
    const code = readFileSync(program, 'utf8');
    assert.ok(code.includes("  'backupPublicKey',\n"));
    writeFileSync(program, code.replace("  'backupPublicKey',\n", ''));
    for (const before of [null, '{ "openRouteServiceTimeoutMs": 9000 }\n']) {
      if (before) writeFileSync(config, before, { mode: 0o600 });
      await assert.rejects(
        setBackupKey({ ...real, patienceMs: 1500 }, publicKey),
        /did not answer with the new settings.*the old ones are back, and Hobo runs/,
      );
      assert.equal(existsSync(config) ? readFileSync(config, 'utf8') : null, before);
      assert.equal(await placeCount(), 2);
    }
  });

  it('says that the old settings are back, and what went wrong first, when Hobo stays down', async () => {
    const real = { ...options, label: SERVICE_LABEL };
    await installService(real);
    const { app, config } = servicePaths(real.home, real.label);
    writeFileSync(join(app, 'server/main.ts'), 'process.exit(1);');
    await assert.rejects(
      setBackupKey({ ...real, patienceMs: 1000 }, publicKey),
      /new settings \(the service does not answer\); the old ones are back, but Hobo does not answer with them either/,
    );
    assert.ok(!existsSync(config));
  });

  it('makes no copies for a rehearsal, so they never pass for the real ones', async () => {
    const cloud = join(options.home, 'Library/Mobile Documents/com~apple~CloudDocs');
    mkdirSync(join(cloud, 'NERV-backups'), { recursive: true });
    await installService(options);
    const { plist } = servicePaths(options.home, options.label);
    assert.doesNotMatch(readFileSync(plist, 'utf8'), /HOBO_COPY_DIR/);
    assert.equal((await serviceStatus(options)).backup, null);
    await assert.rejects(setBackupKey(options, publicKey), /a rehearsal makes no copies/);
    assert.deepEqual(readdirSync(join(cloud, 'NERV-backups')), []);
  });
});
