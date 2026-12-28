import { strict as assert } from 'node:assert';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { startServer } from './app.ts';
import {
  installService,
  keepUpdate,
  restoreService,
  SERVICE_LABEL,
  servicePaths,
  serviceStatus,
  stableNode,
  uninstallService,
  type ServiceOptions,
} from './service.ts';

const ROOT = join(import.meta.dirname, '..');
const LABEL = 'com.example.hobo-test';
const PAGE = '<!doctype html><title>Hobo</title><hobo-root></hobo-root>';

async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((done) => probe.listen(0, '127.0.0.1', done));
  const { port } = probe.address() as AddressInfo;
  await new Promise((done) => probe.close(done));
  return port;
}

/** launchd for a test: `bootstrap` runs what the plist says, as launchd would, with nothing from this shell. */
class FakeMac {
  child?: ChildProcess;
  label = '';
  commit = 'abc1234';
  fullCommit = '0123456789abcdef0123456789abcdef01234567';
  onBuild = () => {};
  readonly calls: string[] = [];
  holders = '';
  readonly run = (command: string, args: string[]) => {
    this.calls.push([command, ...args].join(' '));
    if (command === 'lsof') return { status: this.holders ? 0 : 1, stdout: this.holders };
    if (command === 'git')
      return {
        status: 0,
        stdout:
          args[0] === 'status'
            ? ''
            : `${args.includes('--short') ? this.commit : this.fullCommit}\n`,
      };
    if (command === 'npm') {
      this.onBuild();
      return { status: 0, stdout: '' };
    }
    assert.equal(command, 'launchctl');
    if (args[0] === 'print')
      return this.child && args[1]!.endsWith(`/${this.label}`)
        ? { status: 0, stdout: `\tpid = ${this.child.pid}\n` }
        : { status: 113, stdout: '' };
    if (args[0] === 'bootout') {
      this.child?.kill();
      this.child = undefined;
      return { status: 0, stdout: '' };
    }
    const plist = readFileSync(args[2]!, 'utf8').replaceAll('&amp;', '&');
    const part = (key: string, tag: string) =>
      new RegExp(`<key>${key}</key>\\s*<${tag}>([\\s\\S]*?)</${tag}>`).exec(plist)![1]!;
    const strings = (xml: string) =>
      [...xml.matchAll(/<string>(.*?)<\/string>/g)].map((m) => m[1]!);
    const [node, ...program] = strings(part('ProgramArguments', 'array'));
    const env = part('EnvironmentVariables', 'dict');
    this.label = strings(plist.slice(plist.indexOf('<key>Label')))[0]!;
    const names = [...env.matchAll(/<key>(.*?)<\/key>/g)].map((m) => m[1]!);
    const values = strings(env);
    this.child = spawn(node!, program, {
      cwd: strings(plist.slice(plist.indexOf('WorkingDirectory')))[0]!,
      env: Object.fromEntries(names.map((name, i) => [name, values[i]!])),
      stdio: 'ignore',
    });
    return { status: 0, stdout: '' };
  };
}

describe('the Hobo service (F-037-T01)', () => {
  let dir: string;
  let repo: string;
  let original: string;
  let mac: FakeMac;
  let options: ServiceOptions;

  beforeEach(async () => {
    dir = realpathSync(mkdtempSync(join(tmpdir(), 'hobo-service-')));
    repo = join(dir, 'checkout');
    original = join(repo, 'server/data');
    for (const part of ['server', 'src/app/core', 'src/app/maps', 'package.json'])
      cpSync(join(ROOT, part), join(repo, part), {
        recursive: true,
        filter: (from) => !/\/server\/(data|config\.local\.json)$/.test(from),
      });
    mkdirSync(join(repo, 'dist/hobo/browser'), { recursive: true });
    writeFileSync(join(repo, 'dist/hobo/browser/index.html'), PAGE);
    writeFileSync(join(repo, 'dist/hobo/browser/main-1.js'), 'export {};');

    // Invented data, left in the write-ahead log as a server that was killed leaves it.
    const live = join(dir, 'live');
    const server = await startServer({ host: '127.0.0.1', port: 0, dataDir: live });
    for (const [path, body] of [
      ['places', { name: 'Old Lighthouse' }],
      ['places', { name: 'Fern Cafe' }],
      ['trips', { name: 'Coast Weekend', startDate: '2026-09-05', endDate: '2026-09-06' }],
    ] as const) {
      const res = await fetch(`${server.url}/api/${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.equal(res.status, 201, await res.clone().text());
    }
    mkdirSync(join(live, 'images'), { recursive: true });
    writeFileSync(join(live, 'images/a.png'), 'invented');
    cpSync(live, original, { recursive: true });
    await server.close();
    assert.ok(statSync(join(original, 'hobo.sqlite-wal')).size > 0, 'rows are in the log');

    mac = new FakeMac();
    options = {
      repo,
      home: join(dir, 'home & co'),
      from: original,
      label: LABEL,
      port: await freePort(),
      node: process.execPath,
      run: mac.run,
      patienceMs: 5000,
    };
  });
  afterEach(() => {
    mac.child?.kill();
    rmSync(dir, { recursive: true, force: true });
  });

  const get = async (path: string) => fetch(`http://127.0.0.1:${options.port}${path}`);
  const paths = () => servicePaths(options.home, options.label);
  const loads = () =>
    mac.calls.filter((call) => /launchctl boot/.test(call)).map((c) => c.split(' ')[1]);
  const placeCount = async () => ((await (await get('/api/places')).json()) as unknown[]).length;
  const contents = () =>
    ['hobo.sqlite', 'hobo.sqlite-wal', 'images/a.png'].map((f) =>
      readFileSync(join(original, f)).toString('base64'),
    );

  it('copies the data, starts from its own copy and serves page, API and tools from one address', async () => {
    const before = contents();
    const done = await installService(options);
    assert.deepEqual(done.counts, { places: 2, trips: 1, images: 1 });
    assert.equal(done.copied, true);
    assert.deepEqual(contents(), before, 'the original is unchanged');

    // Not from the checkout: it keeps answering without it.
    rmSync(repo, { recursive: true });
    assert.equal(((await (await get('/api/places')).json()) as unknown[]).length, 2);
    assert.equal(await (await get('/')).text(), PAGE);
    const reply = await fetch(`http://127.0.0.1:${options.port}/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'list_places', arguments: {} },
      }),
    });
    assert.match(await reply.text(), /Old Lighthouse/);
  });

  it('starts with the Mac, on loopback, without a share page whatever the local config says', async () => {
    writeFileSync(
      join(repo, 'server/config.local.json'),
      JSON.stringify({ host: '0.0.0.0', sharePort: 1, openRouteServiceApiKey: 'invented-key' }),
    );
    await installService(options);
    const file = join(options.home, 'Library/LaunchAgents', `${LABEL}.plist`);
    const plist = readFileSync(file, 'utf8');
    assert.match(plist, /<key>RunAtLoad<\/key><true\/>/);
    assert.match(plist, /<key>KeepAlive<\/key><true\/>/);
    assert.match(plist, /<key>HOBO_HOST<\/key><string>127\.0\.0\.1<\/string>/);
    assert.match(plist, /<key>HOBO_SHARE_PORT<\/key><string><\/string>/);
    assert.ok(!plist.includes(repo), 'nothing points at the checkout');
    assert.ok(!plist.includes('invented-key'), 'the key is not in the plist');
    const config = paths().config;
    assert.match(readFileSync(config, 'utf8'), /invented-key/);
    assert.equal(statSync(config).mode & 0o777, 0o600);
    assert.equal(statSync(paths().data).mode & 0o777, 0o700);
  });

  it('serves the share page on the port the owner named, keeps it on an update, and turns it off (F-008-T13)', async () => {
    const sharePort = await freePort();
    await installService({ ...options, sharePort });
    const [trip] = (await (await get('/api/trips')).json()) as { id: string }[];
    const { token } = (await (
      await fetch(`http://127.0.0.1:${options.port}/api/trips/${trip!.id}/shares`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      })
    ).json()) as { token: string };
    const shared = (path: string) => fetch(`http://127.0.0.1:${sharePort}${path}`);
    assert.match(await (await shared(`/s/${token}`)).text(), /Coast Weekend/);
    assert.equal((await shared('/api/trips')).status, 404);
    assert.equal((await serviceStatus(options)).sharePort, sharePort);

    await installService(options);
    assert.equal((await shared(`/s/${token}`)).status, 200, 'an update keeps the port');

    await installService({ ...options, sharePort: null });
    await assert.rejects(shared(`/s/${token}`), 'turned off');
    assert.equal((await serviceStatus(options)).sharePort, null);
    await installService(options);
    await assert.rejects(shared(`/s/${token}`), 'and stays off');
  });

  it('refuses a share port that is taken or is the page port, and changes nothing', async () => {
    await installService(options);
    const other = createServer();
    await new Promise<void>((done) => other.listen(0, '127.0.0.1', done));
    try {
      const { port } = other.address() as AddressInfo;
      const before = readFileSync(paths().plist, 'utf8');
      const started = loads().length;
      await assert.rejects(
        installService({ ...options, sharePort: port }),
        new RegExp(`cannot open port ${port} \\(usually another program has it`),
      );
      await assert.rejects(
        installService({ ...options, sharePort: options.port }),
        /the share page needs a port of its own/,
      );
      assert.equal(readFileSync(paths().plist, 'utf8'), before);
      assert.equal(loads().length, started, 'Hobo was not stopped');
    } finally {
      await new Promise((done) => other.close(done));
    }
  });

  it('runs without the share page when another program took its port, and says so (F-008-T14)', async () => {
    closesSlowly(300);
    const sharePort = await freePort();
    await installService({ ...options, sharePort });
    assert.equal((await serviceStatus(options)).shareMissing, false);

    // The Mac restarts, and another program is first on the share port. The old Hobo has ended by then: it frees its
    // ports before its data (B-018), and a new one started in between stops, for launchd to start again (B-031).
    const ended = once(mac.child!, 'exit');
    mac.run('launchctl', ['bootout', '']);
    await ended;
    const other = createServer((_req, res) => res.end('another program'));
    await new Promise<void>((done) => other.listen(sharePort, '127.0.0.1', done));
    try {
      mac.run('launchctl', ['bootstrap', '', paths().plist]);
      const end = Date.now() + 5000;
      let status = await serviceStatus(options);
      while (!status.running && Date.now() < end) status = await serviceStatus(options);
      assert.equal(status.running, true, 'Hobo runs');
      assert.equal(await placeCount(), 2);
      assert.equal(status.sharePort, sharePort);
      assert.equal(status.shareMissing, true);

      const update = await installService(options);
      assert.equal(update.sharePort, sharePort, 'an update goes on, and keeps the port');
      assert.equal((await serviceStatus(options)).shareMissing, true);
      await installService({ ...options, sharePort: null });
      assert.equal((await serviceStatus(options)).shareMissing, false, 'turned off');
    } finally {
      await new Promise((done) => other.close(done));
    }
  });

  it('keeps the service data on a second install, and does not copy the original again', async () => {
    await installService(options);
    await fetch(`http://127.0.0.1:${options.port}/api/places`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Stone Bridge' }),
    });
    const again = await installService(options);
    assert.equal(again.copied, false);
    assert.equal(again.counts.places, 3);
  });

  /** A version whose port is free `ms` before it has written its last change and closed its data (B-018). */
  const closesSlowly = (ms: number) => {
    const app = join(repo, 'server/app.ts');
    const code = readFileSync(app, 'utf8');
    const close = '        store.close();\n        lock.close();';
    assert.ok(code.includes(close));
    writeFileSync(
      app,
      code.replace(
        close,
        `        await new Promise((done) => setTimeout(done, ${ms}));
        const last = new (process.getBuiltinModule('node:sqlite').DatabaseSync)(join(config.dataDir, 'hobo.sqlite'));
        last.exec('CREATE TABLE IF NOT EXISTS last_change (n INTEGER)');
        last.close();
${close}`,
      ),
    );
  };

  it('takes the snapshot of an update only once the old version has closed its data', async () => {
    closesSlowly(800);
    await installService(options);
    cpSync(join(ROOT, 'server/app.ts'), join(repo, 'server/app.ts'), { force: true });
    await installService(options);
    const [snapshot] = readdirSync(paths().backups);
    const db = new DatabaseSync(join(paths().backups, snapshot!, 'hobo.sqlite'), {
      readOnly: true,
    });
    try {
      assert.ok(
        db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'last_change'").get(),
        'the last change of the old version is in the snapshot',
      );
    } finally {
      db.close();
    }
  });

  it('says so when the old version does not close its data, and changes nothing', async () => {
    closesSlowly(3000);
    await installService(options);
    const [app, plist] = [join(paths().app, 'build.txt'), paths().plist].map((f) =>
      readFileSync(f),
    );
    mac.commit = 'new5678';
    await assert.rejects(
      installService({ ...options, patienceMs: 1000 }),
      /still uses .*data.* The update was not made/,
    );
    assert.deepEqual(readFileSync(join(paths().app, 'build.txt')), app);
    assert.deepEqual(readFileSync(paths().plist), plist);
    assert.ok(!existsSync(paths().held));
  });

  /** A version that never answers and keeps its data for three seconds after it is told to stop. */
  const neverAnswers = () =>
    writeFileSync(
      join(repo, 'server/main.ts'),
      `import { DatabaseSync } from 'node:sqlite';
       const lock = new DatabaseSync(process.env.HOBO_DATA_DIR + '/server.lock');
       lock.exec('BEGIN EXCLUSIVE');
       process.on('SIGTERM', () => setTimeout(() => process.exit(0), 3000));
       setInterval(() => lock.isOpen, 1000);`,
    );

  it('never installs on the copy of a failed first install whose version is slow to stop', async () => {
    neverAnswers();
    await assert.rejects(
      installService({ ...options, patienceMs: 1000 }),
      /^Error: the service does not answer\. Nothing is installed.*set aside in .*data\.unused-/,
    );
    for (const part of [paths().data, paths().app, paths().plist])
      assert.ok(!existsSync(part), part);
    const aside = readdirSync(paths().base).filter((name) => name.startsWith('data.unused-'));
    assert.equal(aside.length, 1, 'its server may still write: set aside, not deleted');
    assert.ok(existsSync(join(paths().base, aside[0]!, 'hobo.sqlite')));
    cpSync(join(ROOT, 'server/main.ts'), join(repo, 'server/main.ts'), { force: true });
    assert.equal((await installService(options)).copied, true, 'the next one copies afresh');
  });

  it('does not come back at the next login when an uninstall gave up waiting', async () => {
    closesSlowly(3000);
    await installService(options);
    await assert.rejects(uninstallService({ ...options, patienceMs: 1000 }), /still uses/);
    assert.ok(!existsSync(paths().plist));
    await uninstallService(options);
    assert.ok(!existsSync(paths().app));
    assert.ok(existsSync(paths().data));
  });

  it('refuses before it changes anything: data in use, no data, a taken port', async () => {
    const home = paths().base;
    mac.holders = '4242\n';
    await assert.rejects(installService(options), /in use by process 4242/);
    mac.holders = '';
    await assert.rejects(installService({ ...options, from: join(dir, 'none') }), /no database at/);
    const other: Server = createServer((_, res) => res.end('other'));
    await new Promise<void>((done) => other.listen(options.port, '127.0.0.1', done));
    try {
      await assert.rejects(installService(options), /cannot open port \d+/);
    } finally {
      await new Promise((done) => other.close(done));
    }
    assert.ok(!existsSync(home) || readdirSync(home).length === 0);
    assert.ok(!mac.calls.some((call) => /bootstrap|bootout/.test(call)));
  });

  it('checks that the original is unused again, just before the copy', async () => {
    mac.onBuild = () => (mac.holders = '4242\n');
    await assert.rejects(installService(options), /in use by process 4242/);
    assert.ok(!existsSync(paths().data));
  });

  it('leaves the running service alone when the new copy cannot be made', async () => {
    await installService(options);
    const before = loads();
    rmSync(join(repo, 'dist'), { recursive: true });
    await assert.rejects(installService(options));
    assert.deepEqual(loads(), before, 'neither stopped nor started');
    assert.equal(await placeCount(), 2);
  });

  it('starts the old version again when the new one never started', async () => {
    await installService(options);
    const plist = readFileSync(paths().plist, 'utf8');
    mac.commit = 'new5678';
    rmSync(paths().backups, { recursive: true, force: true });
    writeFileSync(paths().backups, 'no folder: the snapshot fails');
    await assert.rejects(
      installService({ ...options, node: '/another/node' }),
      /the previous version runs again/,
    );
    assert.equal(await placeCount(), 2);
    assert.equal((await serviceStatus(options)).build, 'abc1234');
    assert.equal(readFileSync(paths().plist, 'utf8'), plist);
  });

  it('never puts the old version on data the new one may have changed; names the snapshot', async () => {
    await installService(options);
    mac.commit = 'new5678';
    writeFileSync(join(repo, 'server/main.ts'), 'process.exit(1);');
    await assert.rejects(installService(options), (error: Error) => {
      const snapshot = /snapshot is in (.*hobo-backup-[^ ,;]+)/.exec(error.message)?.[1];
      assert.ok(snapshot && existsSync(join(snapshot, 'hobo.sqlite')), error.message);
      return true;
    });
    assert.deepEqual(loads(), ['bootstrap', 'bootout', 'bootstrap']);
    assert.equal((await serviceStatus(options)).build, 'new5678');
  });

  /** A version that empties the places, then stops without ever answering. */
  const breakVersion = () =>
    writeFileSync(
      join(repo, 'server/main.ts'),
      `import { DatabaseSync } from 'node:sqlite';
       new DatabaseSync(process.env.HOBO_DATA_DIR + '/hobo.sqlite').exec('DELETE FROM places');
       process.exit(1);`,
    );
  const repairVersion = () =>
    cpSync(join(ROOT, 'server/main.ts'), join(repo, 'server/main.ts'), { force: true });

  it('refuses another install after a version that started and never answered', async () => {
    await installService(options);
    breakVersion();
    const quick = { ...options, patienceMs: 1000 };
    await assert.rejects(installService(quick), /Do not install again[\s\S]*service -- restore/);
    const before = loads();
    repairVersion();
    await assert.rejects(installService(quick), /Do not install again[\s\S]*service -- restore/);
    assert.deepEqual(loads(), before, 'nothing was stopped or started');
  });

  it('brings back data and version after six failed updates in a row, then takes a good one', async () => {
    await installService(options);
    breakVersion();
    mac.commit = 'bad5678';
    const quick = { ...options, patienceMs: 1000 };
    for (let i = 0; i < 6; i++) {
      await assert.rejects(installService(quick), /service -- restore/);
      // Finder leaves these in any folder it shows.
      writeFileSync(join(paths().held, 'backups/.DS_Store'), '');
    }

    const back = await restoreService(options);
    assert.equal(await placeCount(), 2);
    assert.equal((await serviceStatus(options)).build, 'abc1234');
    assert.equal(back.counts.places, 2);
    assert.equal(back.replaced?.places, 0, 'says what the set-aside data held');
    assert.ok(existsSync(join(back.aside!, 'hobo.sqlite')));
    await assert.rejects(restoreService(options), /no failed update/);

    repairVersion();
    mac.commit = 'good999';
    await installService(options);
    assert.equal(await placeCount(), 2);
    assert.equal((await serviceStatus(options)).build, 'good999');
  });

  it('counts an update that answers late as done: no going back, and the next one is taken', async () => {
    await installService(options);
    const main = readFileSync(join(ROOT, 'server/main.ts'), 'utf8');
    writeFileSync(
      join(repo, 'server/main.ts'),
      `await new Promise((done) => setTimeout(done, 2500));\n${main.replace(/^import .*;$/gm, '')}`.replace(
        /^/,
        `${main.match(/^import .*;$/gm)!.join('\n')}\n`,
      ),
    );
    await assert.rejects(installService({ ...options, patienceMs: 500 }), /service -- status/);
    const kept = readdirSync(join(paths().held, 'backups'))[0]!;
    for (let i = 0; i < 40 && !(await serviceStatus(options)).running; i++)
      await new Promise((done) => setTimeout(done, 250));
    assert.ok(!existsSync(paths().held));
    assert.ok(existsSync(join(paths().backups, kept, 'hobo.sqlite')), 'its snapshot is kept');
    repairVersion();
    assert.equal((await installService(options)).counts.places, 2);
  });

  /** The real program with a line of its own before it starts. */
  const mainWith = (line: string) => {
    const main = readFileSync(join(ROOT, 'server/main.ts'), 'utf8');
    const imports = /^import .*;$/gm;
    return `${main.match(imports)!.join('\n')}\n${line}\n${main.replace(imports, '')}`;
  };
  /** A version that empties the places and then answers as if nothing happened. */
  const lossyVersion = () =>
    writeFileSync(
      join(repo, 'server/main.ts'),
      mainWith(`const { DatabaseSync } = await import('node:sqlite');
        const db = new DatabaseSync(process.env.HOBO_DATA_DIR + '/hobo.sqlite');
        db.exec('DELETE FROM places'); db.close();`),
    );

  it('starts nothing on an empty folder when a restore was cut and the Mac restarts (B-017)', async () => {
    await installService(options);
    breakVersion();
    await assert.rejects(installService({ ...options, patienceMs: 1000 }));
    // The new version was only slow: from now on it would answer.
    cpSync(join(ROOT, 'server/main.ts'), join(paths().app, 'server/main.ts'), { force: true });
    const cut = {
      ...options,
      run: (command: string, args: string[]) => {
        const answer = mac.run(command, args);
        // Its copy of the snapshot goes missing while Hobo stops: the data is aside, nothing is in its place.
        if (args[0] === 'bootout') rmSync(join(paths().base, 'incoming'), { recursive: true });
        return answer;
      },
    };
    await assert.rejects(restoreService(cut), /ENOENT/);
    assert.ok(!existsSync(paths().data));

    // The restart: launchd loads every agent file it finds.
    if (existsSync(paths().plist)) {
      mac.run('launchctl', ['bootstrap', 'gui/1', paths().plist]);
      for (let i = 0; i < 40 && !(await get('/api/places').catch(() => null)); i++)
        await new Promise((done) => setTimeout(done, 250));
    }
    const status = await serviceStatus(options);
    assert.equal(status.running, false);
    assert.equal(status.held, true, 'the snapshot is still held, and status says so');
    await assert.rejects(installService(options), /service -- restore/);
    assert.equal((await restoreService(options)).counts.places, 2);
    assert.equal(await placeCount(), 2);
  });

  it('does not take an update that answers but lost data (B-017)', async () => {
    await installService(options);
    lossyVersion();
    mac.commit = 'lossy78';
    await assert.rejects(
      installService(options),
      /2 places, 1 trips, 1 images before[\s\S]*0 places, 1 trips, 1 images now[\s\S]*service -- restore/,
    );
    const status = await serviceStatus(options);
    assert.equal(status.running, true);
    assert.deepEqual(status.lost, {
      before: { places: 2, trips: 1, images: 1 },
      now: { places: 0, trips: 1, images: 1 },
    });
    repairVersion();
    await assert.rejects(installService(options), /service -- restore/);
    assert.equal((await restoreService(options)).counts.places, 2);
    assert.equal((await serviceStatus(options)).lost, null);
    assert.equal((await serviceStatus(options)).build, 'abc1234');
  });

  it('lets the owner say that the missing places were deleted by hand (B-017)', async () => {
    await installService(options);
    await assert.rejects(keepUpdate(options), /no update to keep/);
    lossyVersion();
    await assert.rejects(installService(options), /service -- keep/);
    const kept = readdirSync(join(paths().held, 'backups'))[0]!;
    await keepUpdate(options);
    assert.equal((await serviceStatus(options)).lost, null);
    assert.ok(existsSync(join(paths().backups, kept, 'hobo.sqlite')), 'its snapshot is kept');
    repairVersion();
    assert.equal((await installService(options)).counts.places, 0);
  });

  it('does not keep an update that never answered (B-017)', async () => {
    await installService(options);
    breakVersion();
    await assert.rejects(installService({ ...options, patienceMs: 1000 }));
    await assert.rejects(keepUpdate(options), /does not answer/);
    assert.ok(existsSync(paths().held));
  });

  it('does not count what Finder leaves in the images as an image (B-017)', async () => {
    writeFileSync(join(original, 'images/.DS_Store'), '');
    assert.equal((await installService(options)).counts.images, 1);
  });

  it('finishes a restore that was cut, and never installs over it', async () => {
    await installService(options);
    breakVersion();
    const quick = { ...options, patienceMs: 1000 };
    await assert.rejects(installService(quick));
    // Cut between setting the data aside and putting the snapshot in its place.
    await uninstallService(options);
    renameSync(paths().data, `${paths().data}.failed-cut`);
    repairVersion();
    await assert.rejects(installService(quick), /service -- restore/);
    assert.ok(!existsSync(paths().data), 'the old checkout data was not copied in');
    assert.equal((await restoreService(options)).counts.places, 2);
    assert.equal(await placeCount(), 2);
  });

  it('keeps Hobo running when the snapshot cannot be copied back', async () => {
    await installService(options);
    breakVersion();
    await assert.rejects(installService({ ...options, patienceMs: 1000 }));
    const snapshot = join(paths().held, 'backups', readdirSync(join(paths().held, 'backups'))[0]!);
    rmSync(join(snapshot, 'hobo.sqlite'));
    const before = loads();
    await assert.rejects(restoreService(options));
    assert.deepEqual(loads(), before, 'not stopped');
    assert.ok(existsSync(paths().data));
  });

  it('takes the next update after a cleanup that was cut', async () => {
    await installService(options);
    mkdirSync(join(paths().held, 'backups'), { recursive: true });
    writeFileSync(join(paths().held, 'agent.plist'), 'left over');
    assert.equal((await installService(options)).counts.places, 2);
    assert.ok(!existsSync(paths().held));
  });

  it('leaves nothing of a first install that started and never answered', async () => {
    breakVersion();
    await assert.rejects(
      installService({ ...options, patienceMs: 1000 }),
      /Nothing is installed; the original is unchanged/,
    );
    assert.ok(!existsSync(paths().data) && !existsSync(paths().plist));
    assert.equal((await serviceStatus(options)).loaded, false);
    repairVersion();
    assert.deepEqual((await installService(options)).counts, { places: 2, trips: 1, images: 1 });
  });

  it('copies the original afresh after a first install that never started', async () => {
    const taken = join(options.home, 'Library');
    mkdirSync(options.home, { recursive: true });
    writeFileSync(taken, 'no folder: the agent cannot be written');
    await assert.rejects(installService(options));
    assert.ok(!existsSync(paths().data));
    rmSync(taken);
    assert.equal((await installService(options)).copied, true);
  });

  it('keeps the last five snapshots of the data, one before each update', async () => {
    await installService(options);
    for (const year of [2020, 2021, 2022, 2023, 2024])
      mkdirSync(join(paths().backups, `hobo-backup-${year}`), { recursive: true });
    await installService(options);
    const kept = readdirSync(paths().backups).sort();
    assert.equal(kept.length, 5);
    assert.equal(kept[0], 'hobo-backup-2021');
    assert.ok(existsSync(join(paths().backups, kept[4]!, 'hobo.sqlite')));
  });

  it('keeps another label apart: removing a rehearsal leaves the real service', async () => {
    const real = { ...options, label: SERVICE_LABEL };
    await installService(real);
    await uninstallService(options);
    const status = await serviceStatus(real);
    assert.equal(status.running, true);
    assert.equal(status.build, 'abc1234');
    assert.throws(() => servicePaths(options.home, '../elsewhere'), /label/);
  });

  it('tells its state, and uninstalling keeps the data', async () => {
    assert.equal((await serviceStatus(options)).running, false);
    await installService(options);
    const status = await serviceStatus(options);
    assert.equal(status.running, true);
    assert.equal(status.build, 'abc1234');
    assert.deepEqual(status.counts, { places: 2, trips: 1, images: 1 });
    await uninstallService(options);
    assert.equal((await serviceStatus(options)).running, false);
    assert.ok(!existsSync(join(options.home, 'Library/LaunchAgents', `${LABEL}.plist`)));
    assert.ok(!existsSync(paths().app));
    assert.ok(existsSync(join(paths().data, 'hobo.sqlite')));
    assert.ok(existsSync(join(original, 'hobo.sqlite')));
  });

  it('names the Node link Homebrew moves on an upgrade, not the versioned folder it removes', () => {
    const node = join(dir, 'brew/Cellar/node/1.0.0_1/bin/node');
    mkdirSync(dirname(node), { recursive: true });
    writeFileSync(node, '');
    assert.equal(stableNode(node), node, 'no link: the running Node');
    mkdirSync(join(dir, 'brew/opt'));
    symlinkSync('../Cellar/node/1.0.0_1', join(dir, 'brew/opt/node'));
    assert.equal(stableNode(node), join(dir, 'brew/opt/node/bin/node'));
  });

  it('writes app.json (0600) and serves /app/health cleanly (F-038-T01)', async () => {
    writeFileSync(
      join(repo, 'server/config.local.json'),
      JSON.stringify({ openRouteServiceApiKey: 'invented-secret-key' }),
    );
    await installService(options);

    const manifestPath = join(paths().app, 'app.json');
    assert.equal(statSync(manifestPath).mode & 0o777, 0o600);
    const rawManifest = readFileSync(manifestPath, 'utf8');
    const manifest = JSON.parse(rawManifest) as Record<string, unknown>;
    const version = (
      JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { version: string }
    ).version;

    const expectedKeys = [
      'address',
      'contract',
      'data',
      'icon',
      'id',
      'name',
      'runs',
      'source',
      'version',
      'what',
    ];
    assert.deepEqual(Object.keys(manifest).sort(), expectedKeys);
    assert.equal('build' in manifest, false);
    assert.equal(manifest['contract'], 1);
    assert.equal(manifest['id'], 'hobo');
    assert.equal(manifest['name'], 'Hobo');
    assert.equal(manifest['icon'], '🗺️');
    const what = manifest['what'] as Record<string, unknown>;
    assert.deepEqual(Object.keys(what).sort(), ['en', 'it']);
    assert.equal(typeof what['en'], 'string');
    assert.equal(typeof what['it'], 'string');
    assert.ok((what['en'] as string).length > 0 && (what['it'] as string).length > 0);
    assert.equal(manifest['version'], version);
    assert.deepEqual(manifest['source'], { checkout: repo, commit: mac.fullCommit });
    assert.match((manifest['source'] as { commit: string }).commit, /^[0-9a-f]{40}$/);
    assert.equal(manifest['address'], `http://127.0.0.1:${options.port}`);
    assert.equal(manifest['runs'], 'always');
    assert.equal(manifest['data'], 'own');

    const healthRes = await get('/app/health');
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('cache-control'), 'no-store');
    const rawHealth = await healthRes.text();
    const health = JSON.parse(rawHealth) as Record<string, unknown>;
    assert.deepEqual(Object.keys(health).sort(), ['app', 'busy', 'lastUse', 'version']);
    assert.equal(health['app'], 'hobo');
    assert.equal(health['version'], version);
    assert.equal(health['busy'], false);
    assert.ok(!Number.isNaN(Date.parse(health['lastUse'] as string)));

    // Neither app.json nor /app/health holds a place, trip, API key or owner data folder.
    for (const text of [rawManifest, rawHealth]) {
      assert.doesNotMatch(text, /Old Lighthouse|Fern Cafe|Coast Weekend|invented-secret-key/);
      assert.ok(!text.includes(paths().data));
    }
    assert.ok(!rawHealth.includes(repo));

    // Page answers from the installed service carry frame-ancestors 'none'.
    const pageRes = await get('/');
    assert.equal(pageRes.headers.get('content-security-policy'), "frame-ancestors 'none'");
  });

  it('writes logs under logs/ and keeps the old log on an update (F-038-T01)', async () => {
    const beforeData = contents();
    await installService(options);
    const plist = readFileSync(paths().plist, 'utf8');
    assert.equal(paths().log, join(paths().base, 'logs', 'service.log'));
    for (const key of ['StandardOutPath', 'StandardErrorPath']) {
      const pattern = new RegExp(`<key>${key}</key><string>[^<]*/logs/service\\.log</string>`);
      assert.match(plist, pattern);
    }
    assert.equal(statSync(paths().logs).mode & 0o777, 0o700);

    // An update from a pre-logs install keeps the legacy log and copies it into logs/.
    const legacyLog = join(paths().base, 'service.log');
    rmSync(paths().log, { force: true });
    writeFileSync(legacyLog, 'before logs folder\n');
    await installService(options);
    assert.equal(readFileSync(legacyLog, 'utf8'), 'before logs folder\n');
    assert.match(readFileSync(paths().log, 'utf8'), /before logs folder/);

    // A later update keeps what is already in logs/service.log.
    writeFileSync(paths().log, 'first run\n');
    await installService(options);
    assert.match(readFileSync(paths().log, 'utf8'), /first run/);
    assert.deepEqual(contents(), beforeData, 'the original data folder is unchanged');
  });
});

describe('one server per data folder, and the built page (F-037-T01)', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'hobo-page-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('refuses a second server on the same data, and frees it on close', async () => {
    const config = { host: '127.0.0.1', port: 0, dataDir: join(dir, 'data') };
    const first = await startServer(config);
    await assert.rejects(startServer(config), /another Hobo server uses/);
    await first.close();
    await (await startServer(config)).close();
  });

  it('serves the page and its routes, and nothing outside the page folder', async () => {
    const pageDir = join(dir, 'page');
    mkdirSync(pageDir);
    writeFileSync(join(pageDir, 'index.html'), PAGE);
    writeFileSync(join(pageDir, 'main-1.js'), 'export {};');
    writeFileSync(join(dir, 'secret.txt'), 'secret');
    const server = await startServer({
      host: '127.0.0.1',
      port: 0,
      dataDir: join(dir, 'data'),
      pageDir,
    });
    try {
      const get = (path: string) => fetch(server.url + path);
      assert.equal(await (await get('/trips/abc')).text(), PAGE);
      const script = await get('/main-1.js');
      assert.match(script.headers.get('content-type')!, /javascript/);
      assert.equal(script.headers.get('x-frame-options'), 'DENY');
      assert.equal((await get('/missing.js')).status, 404);
      assert.equal((await get('/api/nothing')).status, 404);
      assert.equal((await get('/..%2fsecret.txt')).status, 404);
      assert.equal((await fetch(server.url, { method: 'POST' })).status, 405);
    } finally {
      await server.close();
    }
  });
});
