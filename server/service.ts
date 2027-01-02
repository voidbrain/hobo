import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { basename, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as wait } from 'node:timers/promises';
import { appManifest, readAppVersion, type AppManifest } from './app-health.ts';
import { createBackup, LOCK_WAIT_MS, pruneBackups, restoreBackup } from './backup.ts';
import { dataFree } from './data-lock.ts';
import { copyDirOf, type CopyStatus } from './nightly-copy.ts';

/** The launchd service that keeps Hobo running on the Mac (F-037). Fixed, so NERV's address never changes. */
export const SERVICE_LABEL = 'com.voidbrain.hobo';
export const SERVICE_PORT = 4330;
/** Snapshots of the service's data kept, one taken before each update. */
const SNAPSHOTS = 5;

export type Run = (
  command: string,
  args: string[],
  cwd?: string,
) => { status: number | null; stdout: string };

export interface ServiceOptions {
  /** The checkout the service's own copy is made from. */
  repo: string;
  /** The user's home: `.hobo/` and `Library/LaunchAgents/` live in it. */
  home: string;
  /** The data folder copied at the first install. */
  from: string;
  label: string;
  port: number;
  /** The share page's own port, `null` for no share page; left out, an install keeps the choice of the last one. */
  sharePort?: number | null;
  node: string;
  run: Run;
  /** How long launchd and the service may take to answer. */
  patienceMs: number;
}

export interface DataCounts {
  places: number;
  trips: number;
  images: number;
}

/** Homebrew removes Cellar/node/<version> on an upgrade; its opt/node link moves to the new one. */
export function stableNode(node: string): string {
  const link = node.replace(/\/Cellar\/([^/]+)\/[^/]+\/bin\/node$/, '/opt/$1/bin/node');
  return existsSync(link) ? link : node;
}

/** Another label (a rehearsal) has a folder of its own, so removing it never reaches the real service. */
export function servicePaths(home: string, label: string) {
  if (!/^[A-Za-z0-9][A-Za-z0-9.-]*$/.test(label))
    throw new Error('a label is letters, digits, . and -');
  const base = join(home, label === SERVICE_LABEL ? '.hobo' : `.hobo-${label}`);
  return {
    base,
    app: join(base, 'app'),
    data: join(base, 'data'),
    backups: join(base, 'backups'),
    held: join(base, 'before-update'),
    config: join(base, 'config.local.json'),
    logs: join(base, 'logs'),
    log: join(base, 'logs', 'service.log'),
    plist: join(home, 'Library/LaunchAgents', `${label}.plist`),
  };
}

/** Without the `.DS_Store` Finder leaves in a folder it shows. */
function imageCount(dataDir: string): number {
  const images = join(dataDir, 'images');
  return existsSync(images)
    ? readdirSync(images).filter((name) => !name.startsWith('.')).length
    : 0;
}

function countData(dataDir: string): DataCounts {
  const db = new DatabaseSync(join(dataDir, 'hobo.sqlite'), {
    readOnly: true,
    timeout: LOCK_WAIT_MS,
  });
  try {
    const rows = (table: string) =>
      db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(table)
        ? Number(db.prepare(`SELECT count(*) AS n FROM ${table}`).get()!['n'])
        : 0;
    return {
      places: rows('places'),
      trips: rows('trips'),
      images: imageCount(dataDir),
    };
  } finally {
    db.close();
  }
}

const escapeXml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** The share port the installed agent has; null without one. */
function installedSharePort(plist: string): number | null {
  const port = existsSync(plist)
    ? /<key>HOBO_SHARE_PORT<\/key><string>(\d+)</.exec(readFileSync(plist, 'utf8'))?.[1]
    : undefined;
  return port ? Number(port) : null;
}

function plistOf(options: ServiceOptions, sharePort: number | null): string {
  const paths = servicePaths(options.home, options.label);
  // A rehearsal makes no copies: they could pass for the real ones (F-019-T04).
  const copyDir = options.label === SERVICE_LABEL ? copyDirOf(options.home, options.run) : null;
  const text = (value: string) => `<string>${escapeXml(value)}</string>`;
  // The environment wins over config.local.json: loopback only, and a share page only when the install named its port.
  const env = {
    HOBO_HOST: '127.0.0.1',
    HOBO_PORT: String(options.port),
    HOBO_SHARE_PORT: sharePort === null ? '' : String(sharePort),
    HOBO_DATA_DIR: paths.data,
    HOBO_CONFIG_DIR: paths.base,
    HOBO_PAGE_DIR: join(paths.app, 'page'),
    ...(copyDir && { HOBO_COPY_DIR: copyDir }),
  };
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key>${text(options.label)}
  <key>ProgramArguments</key><array>${text(stableNode(options.node))}${text(join(paths.app, 'server/main.ts'))}</array>
  <key>WorkingDirectory</key>${text(paths.base)}
  <key>EnvironmentVariables</key><dict>${Object.entries(env)
    .map(([key, value]) => `<key>${key}</key>${text(value)}`)
    .join('')}</dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key>${text(paths.log)}
  <key>StandardErrorPath</key>${text(paths.log)}
</dict></plist>
`;
}

const target = (label: string) => `gui/${process.getuid!()}/${label}`;
export const isLoaded = ({ run, label }: ServiceOptions) =>
  run('launchctl', ['print', target(label)]).status === 0;

export async function portFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.once('error', () => resolve(false));
    probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(true)));
  });
}

/** Tries again every quarter of a second: launchd answers before a change is complete. */
export async function eventually(
  { patienceMs }: ServiceOptions,
  attempt: () => boolean | Promise<boolean>,
  failure: string,
) {
  const end = Date.now() + patienceMs;
  while (!(await attempt())) {
    if (Date.now() > end) throw new Error(failure);
    await wait(250);
  }
}

/**
 * Unloads the service and waits until launchd has let go of it, and its program of the data: the port is free
 * before the last change is written and the database closed (B-018).
 */
export async function stop(options: ServiceOptions): Promise<void> {
  if (isLoaded(options)) {
    options.run('launchctl', ['bootout', target(options.label)]);
    await eventually(options, () => !isLoaded(options), `launchd did not stop ${options.label}`);
  }
  const { data } = servicePaths(options.home, options.label);
  await eventually(options, () => dataFree(data), `a Hobo server still uses ${data}`);
}

async function served(port: number): Promise<Pick<DataCounts, 'places' | 'trips'> | undefined> {
  try {
    const count = async (path: string) => {
      const res = await fetch(`http://127.0.0.1:${port}/api/${path}`, {
        signal: AbortSignal.timeout(2000),
      });
      const rows: unknown = res.ok ? await res.json() : undefined;
      if (!Array.isArray(rows)) throw new Error('not Hobo');
      return rows.length;
    };
    return { places: await count('places'), trips: await count('trips') };
  } catch {
    return undefined;
  }
}

/** True when Hobo runs and says that its share page has no port; an older version does not tell. */
async function shareIsMissing(port: number): Promise<boolean> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/share-page`, {
      signal: AbortSignal.timeout(2000),
    });
    return res.ok && ((await res.json()) as { port: number | null }).port === null;
  } catch {
    return false;
  }
}

function assertCanCopy({ from, run }: ServiceOptions): void {
  const database = join(from, 'hobo.sqlite');
  if (!existsSync(database)) throw new Error(`no database at ${database}: name its folder, --from`);
  // Changes made in a server that still runs on the original would be missing from the copy.
  const holders = run('lsof', ['-t', '--', database]).stdout.trim().split(/\s+/).join(', ');
  if (holders) throw new Error(`${database} is in use by process ${holders}: stop it first`);
}

/** A snapshot of the original, moved into place only when it holds the same number of everything. */
function copyData(from: string, base: string, data: string): void {
  const incoming = join(base, 'incoming');
  rmSync(incoming, { recursive: true, force: true });
  try {
    const snapshot = createBackup(from, incoming);
    const [original, copy] = [countData(from), countData(snapshot)];
    if (JSON.stringify(original) !== JSON.stringify(copy))
      throw new Error(
        `the copy differs from the original: ${JSON.stringify(copy)} instead of ${JSON.stringify(original)}`,
      );
    chmodSync(snapshot, 0o700);
    renameSync(snapshot, data);
  } finally {
    rmSync(incoming, { recursive: true, force: true });
  }
}

/** The service's own copy of the server and the built page, so no branch switch or `npm ci` reaches it. */
function copyApp(repo: string, next: string, build: string, manifest: AppManifest): void {
  rmSync(next, { recursive: true, force: true });
  const local = [join(repo, 'server/data'), join(repo, 'server/config.local.json')];
  for (const part of ['package.json', 'server', 'src/app/core', 'src/app/maps'])
    cpSync(join(repo, part), join(next, part), {
      recursive: true,
      filter: (file) => !local.includes(file) && !/\.(test|spec)\.ts$/.test(file),
    });
  cpSync(join(repo, 'dist/hobo/browser'), join(next, 'page'), { recursive: true });
  writeFileSync(join(next, 'build.txt'), build);
  const manifestPath = join(next, 'app.json');
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  chmodSync(manifestPath, 0o600);
}

/** Loads the agent. When it returns, launchd has it and its program may have run. */
export async function start(options: ServiceOptions, plist: string): Promise<void> {
  await eventually(
    options,
    () =>
      options.run('launchctl', ['bootstrap', `gui/${process.getuid!()}`, plist]).status === 0 ||
      isLoaded(options),
    `launchctl could not load ${plist}`,
  );
}

export const answers = (options: ServiceOptions) =>
  eventually(
    options,
    async () => (await served(options.port)) !== undefined,
    'the service does not answer',
  );

/**
 * What an update keeps until the new version answers, in `before-update/`: the data's snapshot, the old program and
 * its agent file. It is complete before the new version starts, and one rule covers a failed, slow or interrupted
 * update: while a snapshot is in there, nothing is installed; it leaves only when the installed version answers with
 * no less data than the snapshot holds, or when the owner says so (`keepUpdate`).
 */
function heldParts(held: string) {
  const backups = join(held, 'backups');
  const name = existsSync(backups)
    ? readdirSync(backups).find((entry) => entry.startsWith('hobo-backup-'))
    : undefined;
  return {
    backups,
    snapshot: name ? join(backups, name) : null,
    app: join(held, 'app'),
    plist: join(held, 'agent.plist'),
  };
}

function unfinished(paths: ReturnType<typeof servicePaths>): string {
  const { snapshot, app } = heldParts(paths.held);
  return `The new version of Hobo has not answered. Do not install again yet.
It may only be slow: npm run service -- status. If that says Hobo is running, the update worked.
If not, go back: npm run service -- restore
(It puts back the data and the version from before the update, and sets today's data aside.)
The data's snapshot is in ${snapshot}; the version before the update is in ${app}
What went wrong: ${paths.log}`;
}

/** The kept snapshot joins the others; only then the rest of what an update kept goes. */
function release(paths: ReturnType<typeof servicePaths>): void {
  const { snapshot } = heldParts(paths.held);
  mkdirSync(paths.backups, { recursive: true, mode: 0o700 });
  if (snapshot) renameSync(snapshot, join(paths.backups, basename(snapshot)));
  rmSync(paths.held, { recursive: true, force: true });
  pruneBackups(paths.backups, SNAPSHOTS);
}

export interface LostData {
  before: DataCounts;
  now: DataCounts;
}

/** What the running version shows, when that is less than the held snapshot has; null when all is there. */
function lostData(
  paths: ReturnType<typeof servicePaths>,
  answer: Pick<DataCounts, 'places' | 'trips'>,
): LostData | null {
  const { snapshot } = heldParts(paths.held);
  if (!snapshot) return null;
  const before = countData(snapshot);
  const now = { ...answer, images: imageCount(paths.data) };
  return now.places < before.places || now.trips < before.trips || now.images < before.images
    ? { before, now }
    : null;
}

export const listCounts = (c: DataCounts) =>
  `${c.places} places, ${c.trips} trips, ${c.images} images`;

export const lostMessage = ({ before, now }: LostData) =>
  `The new version of Hobo runs, but data is missing: ${listCounts(before)} before the update, ${listCounts(now)} now. Do not install again yet.
Go back: npm run service -- restore
(It puts back the data and the version from before the update, and sets today's data aside.)
Only if you deleted the missing ones yourself: npm run service -- keep`;

/** An update that answered late is done, unless data is missing: then it says what. */
async function settle(options: ServiceOptions): Promise<LostData | null> {
  const paths = servicePaths(options.home, options.label);
  if (!existsSync(paths.held) || !isLoaded(options)) return null;
  const answer = await served(options.port);
  if (!answer) return null;
  const lost = lostData(paths, answer);
  if (!lost) release(paths);
  return lost;
}

/** The owner's word that the missing data was deleted by hand: the update is done. */
export async function keepUpdate(options: ServiceOptions): Promise<void> {
  const paths = servicePaths(options.home, options.label);
  if (!heldParts(paths.held).snapshot) throw new Error('there is no update to keep');
  if (!isLoaded(options) || !(await served(options.port)))
    throw new Error('the new version does not answer: there is nothing to keep yet');
  release(paths);
}

/**
 * Installs the service, or updates it to this checkout; the data is copied only when it has none yet.
 * The new version is complete before the old one stops. If it then never started, the old one runs again;
 * once it started it may have changed the data, so nothing more is installed until it answers or the owner goes back.
 */
export async function installService(
  options: ServiceOptions,
): Promise<{ copied: boolean; counts: DataCounts; sharePort: number | null }> {
  const { repo, home, label, port, run } = options;
  const paths = servicePaths(home, label);
  const missing = await settle(options);
  if (missing) throw new Error(lostMessage(missing));
  if (heldParts(paths.held).snapshot) throw new Error(unfinished(paths));
  const copied = !existsSync(join(paths.data, 'hobo.sqlite'));
  if (copied) assertCanCopy(options);
  const current = installedSharePort(paths.plist);
  const sharePort = options.sharePort === undefined ? current : options.sharePort;
  if (sharePort === port) throw new Error('the share page needs a port of its own');
  const taken = (used: number) => `Hobo cannot open port ${used} (usually another program has it)`;
  if (!isLoaded(options) && !(await portFree(port))) throw new Error(taken(port));
  // The port it has already is not checked: Hobo may be on it, and runs without it (F-008-T14).
  if (sharePort !== null && sharePort !== current && !(await portFree(sharePort)))
    throw new Error(taken(sharePort));
  if (run('npm', ['run', 'build'], repo).status !== 0) throw new Error('npm run build failed');
  const head = run('git', ['rev-parse', 'HEAD'], repo);
  const fullCommit = head.status === 0 ? head.stdout.trim() : '';
  const manifest = appManifest({
    version: readAppVersion(repo),
    checkout: resolve(repo),
    commit: fullCommit,
    address: `http://127.0.0.1:${port}`,
  });
  const commit = run('git', ['rev-parse', '--short', 'HEAD'], repo).stdout.trim();
  const dirty = run('git', ['status', '--porcelain'], repo).stdout.trim() ? ' with changes' : '';

  if (copied) assertCanCopy(options);
  mkdirSync(paths.base, { recursive: true, mode: 0o700 });
  const next = `${paths.app}.next`;
  copyApp(repo, next, commit + dirty, manifest);
  const localConfig = join(repo, 'server/config.local.json');
  if (!existsSync(paths.config) && existsSync(localConfig)) {
    copyFileSync(localConfig, paths.config);
    chmodSync(paths.config, 0o600);
  }
  if (copied) copyData(options.from, paths.base, paths.data);

  const holding = `${paths.held}.next`;
  let started = false;
  try {
    await stop(options);
    await eventually(options, () => portFree(port), taken(port));
    mkdirSync(paths.backups, { recursive: true, mode: 0o700 });
    mkdirSync(paths.logs, { recursive: true, mode: 0o700 });
    const legacyLog = join(paths.base, 'service.log');
    if (existsSync(legacyLog) && !existsSync(paths.log)) {
      copyFileSync(legacyLog, paths.log);
      chmodSync(paths.log, 0o600);
    }
    if (!copied) {
      for (const old of [holding, paths.held]) rmSync(old, { recursive: true, force: true });
      const parts = heldParts(holding);
      createBackup(paths.data, parts.backups, 1);
      if (existsSync(paths.app)) cpSync(paths.app, parts.app, { recursive: true });
      if (existsSync(paths.plist)) copyFileSync(paths.plist, parts.plist);
      renameSync(holding, paths.held);
    }
    rmSync(paths.app, { recursive: true, force: true });
    renameSync(next, paths.app);
    mkdirSync(join(home, 'Library/LaunchAgents'), { recursive: true });
    writeFileSync(paths.plist, plistOf(options, sharePort), { mode: 0o600 });
    await start(options, paths.plist);
    started = true;
    await answers(options);
  } catch (error) {
    const reason = (error as Error).message;
    const fail = (message: string) => new Error(message, { cause: error });
    rmSync(next, { recursive: true, force: true });
    rmSync(holding, { recursive: true, force: true });
    if (copied) {
      // A copy no one used: the next install takes it afresh from the original. While its server may still write to
      // it, it is set aside instead, so that no later install runs on it.
      const stopped = await stop(options).then(
        () => true,
        () => false,
      );
      const aside = `${paths.data}.unused-${new Date().toISOString().replace(/[:.]/g, '-')}`;
      if (stopped) rmSync(paths.data, { recursive: true, force: true });
      else renameSync(paths.data, aside);
      for (const part of [paths.app, paths.plist]) rmSync(part, { recursive: true, force: true });
      const kept = stopped ? '' : ` The unused copy is set aside in ${aside}.`;
      throw fail(
        `${reason}. Nothing is installed; the original is unchanged.${kept} See ${paths.log}`,
      );
    }
    if (started) throw fail(unfinished(paths));
    if (existsSync(paths.held)) {
      const old = copyHeld(paths);
      await putBack(options, old);
      release(paths);
    } else if (existsSync(paths.plist) && !isLoaded(options)) await start(options, paths.plist);
    if (!existsSync(paths.plist)) throw fail(`${reason}. Nothing is installed; the data is kept.`);
    const back = await answers(options).then(
      () => true,
      () => false,
    );
    throw fail(
      back
        ? `${reason}. The update was not made; the previous version runs again.`
        : `${reason}. The update was not made; the previous version does not answer yet: npm run service -- status`,
    );
  }
  if (!copied) {
    const answer = await served(port);
    if (!answer) throw new Error(unfinished(paths));
    const lost = lostData(paths, answer);
    if (lost) throw new Error(lostMessage(lost));
    release(paths);
  }
  return { copied, counts: countData(paths.data), sharePort };
}

/** A copy of the program from before the update, ready to take its place; null if there was none. */
function copyHeld(paths: ReturnType<typeof servicePaths>): string | null {
  const { app, plist } = heldParts(paths.held);
  if (!existsSync(app) || !existsSync(plist)) return null;
  const old = `${paths.app}.old`;
  rmSync(old, { recursive: true, force: true });
  cpSync(app, old, { recursive: true });
  return old;
}

/** Starts the version from before the update; without one, nothing is installed. */
async function putBack(options: ServiceOptions, old: string | null): Promise<void> {
  const paths = servicePaths(options.home, options.label);
  rmSync(paths.app, { recursive: true, force: true });
  rmSync(paths.plist, { force: true });
  if (!old) return;
  renameSync(old, paths.app);
  copyFileSync(heldParts(paths.held).plist, paths.plist);
  if (!isLoaded(options)) await start(options, paths.plist);
}

/**
 * Back to the data and the version from before an update that did not answer. Everything is copied before Hobo stops;
 * the present data is set aside, not deleted. Safe to run again when it was cut.
 */
export async function restoreService(options: ServiceOptions): Promise<{
  counts: DataCounts;
  running: boolean;
  /** Where the replaced data is, and what it holds; null when there was none, or it cannot be read. */
  aside: string | null;
  replaced: DataCounts | null;
}> {
  const paths = servicePaths(options.home, options.label);
  const { snapshot } = heldParts(paths.held);
  if (!snapshot) throw new Error('there is no failed update to go back from');
  const incoming = join(paths.base, 'incoming');
  rmSync(incoming, { recursive: true, force: true });
  restoreBackup(snapshot, incoming);
  chmodSync(incoming, 0o700);
  const old = copyHeld(paths);

  await stop(options);
  await eventually(options, () => portFree(options.port), `port ${options.port} is still in use`);
  // First of all, so that a restart of the Mac in the middle of this starts nothing on an empty folder (B-017).
  rmSync(paths.plist, { force: true });
  let aside: string | null = null;
  let replaced: DataCounts | null = null;
  if (existsSync(paths.data)) {
    try {
      replaced = countData(paths.data);
    } catch {
      // unreadable: kept as it is
    }
    aside = `${paths.data}.failed-${new Date().toISOString().replace(/[:.]/g, '-')}`;
    renameSync(paths.data, aside);
  }
  renameSync(incoming, paths.data);
  mkdirSync(paths.logs, { recursive: true, mode: 0o700 });
  await putBack(options, old);
  if (old) await answers(options);
  release(paths);
  return { counts: countData(paths.data), running: old !== null, aside, replaced };
}

export async function serviceStatus(options: ServiceOptions): Promise<{
  loaded: boolean;
  running: boolean;
  build: string | null;
  /** The share page's port; null without one. */
  sharePort: number | null;
  /** Hobo runs without its share page: another program has the port. */
  shareMissing: boolean;
  counts: DataCounts | null;
  /** How the copy outside this Mac stands; null when Hobo does not answer. */
  backup: CopyStatus | null;
  /** An update that runs with less data than before it; its snapshot is held. */
  lost: LostData | null;
  /** A snapshot is held: an update or a restore is not finished. */
  held: boolean;
}> {
  const paths = servicePaths(options.home, options.label);
  const lost = await settle(options);
  const build = join(paths.app, 'build.txt');
  const loaded = isLoaded(options);
  const running = loaded && (await served(options.port)) !== undefined;
  const sharePort = installedSharePort(paths.plist);
  return {
    loaded,
    running,
    build: existsSync(build) ? readFileSync(build, 'utf8') : null,
    sharePort,
    shareMissing: running && sharePort !== null && (await shareIsMissing(options.port)),
    counts: existsSync(join(paths.data, 'hobo.sqlite')) ? countData(paths.data) : null,
    backup: running ? await backupStatus(options.port) : null,
    lost,
    held: heldParts(paths.held).snapshot !== null,
  };
}

async function backupStatus(port: number): Promise<CopyStatus | null> {
  const res = await fetch(`http://127.0.0.1:${port}/api/backup`);
  return res.ok ? ((await res.json()) as CopyStatus | null) : null;
}

/** Removes the service and its copy of the program. The data, its snapshots and the settings stay. */
export async function uninstallService(options: ServiceOptions): Promise<void> {
  const paths = servicePaths(options.home, options.label);
  // First, so that Hobo does not start at the next login if the wait below runs out.
  rmSync(paths.plist, { force: true });
  await stop(options);
  rmSync(paths.app, { recursive: true, force: true });
}
