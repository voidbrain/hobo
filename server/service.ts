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
import { basename, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as wait } from 'node:timers/promises';
import { createBackup, pruneBackups, restoreBackup } from './backup.ts';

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
  node: string;
  run: Run;
  /** How long launchd and the service may take to answer. */
  patienceMs: number;
  /** Install although an update failed: the owner chose to go on with the data as it is. */
  goOn?: boolean;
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
    log: join(base, 'service.log'),
    plist: join(home, 'Library/LaunchAgents', `${label}.plist`),
  };
}

function countData(dataDir: string): DataCounts {
  const db = new DatabaseSync(join(dataDir, 'hobo.sqlite'), { readOnly: true });
  try {
    const rows = (table: string) =>
      db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(table)
        ? Number(db.prepare(`SELECT count(*) AS n FROM ${table}`).get()!['n'])
        : 0;
    const images = join(dataDir, 'images');
    return {
      places: rows('places'),
      trips: rows('trips'),
      images: existsSync(images) ? readdirSync(images).length : 0,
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

function plistOf(options: ServiceOptions): string {
  const paths = servicePaths(options.home, options.label);
  const text = (value: string) => `<string>${escapeXml(value)}</string>`;
  // The environment wins over config.local.json: loopback only, and no share page.
  const env = {
    HOBO_HOST: '127.0.0.1',
    HOBO_PORT: String(options.port),
    HOBO_SHARE_PORT: '',
    HOBO_DATA_DIR: paths.data,
    HOBO_CONFIG_DIR: paths.base,
    HOBO_PAGE_DIR: join(paths.app, 'page'),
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
const isLoaded = ({ run, label }: ServiceOptions) =>
  run('launchctl', ['print', target(label)]).status === 0;

async function portFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.once('error', () => resolve(false));
    probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(true)));
  });
}

/** Tries again every quarter of a second: launchd answers before a change is complete. */
async function eventually(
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

/** Unloads the service and waits until launchd has let go of it. */
async function stop(options: ServiceOptions): Promise<void> {
  if (!isLoaded(options)) return;
  options.run('launchctl', ['bootout', target(options.label)]);
  await eventually(options, () => !isLoaded(options), `launchd did not stop ${options.label}`);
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
function copyApp(repo: string, next: string, build: string): void {
  rmSync(next, { recursive: true, force: true });
  const local = [join(repo, 'server/data'), join(repo, 'server/config.local.json')];
  for (const part of ['package.json', 'server', 'src/app/core', 'src/app/maps'])
    cpSync(join(repo, part), join(next, part), {
      recursive: true,
      filter: (file) => !local.includes(file) && !/\.(test|spec)\.ts$/.test(file),
    });
  cpSync(join(repo, 'dist/hobo/browser'), join(next, 'page'), { recursive: true });
  writeFileSync(join(next, 'build.txt'), build);
}

/** Loads the agent. When it returns, launchd has it and its program may have run. */
async function start(options: ServiceOptions, plist: string): Promise<void> {
  await eventually(
    options,
    () =>
      options.run('launchctl', ['bootstrap', `gui/${process.getuid!()}`, plist]).status === 0 ||
      isLoaded(options),
    `launchctl could not load ${plist}`,
  );
}

const answers = (options: ServiceOptions) =>
  eventually(
    options,
    async () => (await served(options.port)) !== undefined,
    'the service does not answer',
  );

/**
 * What an update keeps until it succeeds, in `before-update/`: the data's snapshot, the old program and its agent
 * file. It is complete before the new version starts, so an update that fails or is cut short leaves it there; no
 * later install replaces it.
 */
function heldParts(held: string) {
  const backups = join(held, 'backups');
  const name = existsSync(backups) ? readdirSync(backups)[0] : undefined;
  return {
    backups,
    snapshot: name ? join(backups, name) : null,
    app: join(held, 'app'),
    plist: join(held, 'agent.plist'),
  };
}

function failedUpdate(paths: ReturnType<typeof servicePaths>): string {
  const { snapshot, app } = heldParts(paths.held);
  return `An update of Hobo failed after its new version started. Do not install again: go back first.
The data's snapshot is in ${snapshot}; the version before the update is in ${app}
To go back: npm run service -- restore
(It stops Hobo, sets today's data aside, puts back that data and version, and starts them.)
What went wrong: ${paths.log}
Only to go on with the data as it is now: npm run service -- install --go-on`;
}

/** The kept snapshot joins the others; the rest of what an update kept goes. */
function release(paths: ReturnType<typeof servicePaths>): void {
  const { snapshot } = heldParts(paths.held);
  if (snapshot) renameSync(snapshot, join(paths.backups, basename(snapshot)));
  rmSync(paths.held, { recursive: true, force: true });
}

/**
 * Installs the service, or updates it to this checkout; the data is copied only when it has none yet.
 * The new version is complete before the old one stops. If it then never started, the old one runs again;
 * once it started it may have changed the data, so nothing more is installed until the owner goes back or on.
 */
export async function installService(
  options: ServiceOptions,
): Promise<{ copied: boolean; counts: DataCounts }> {
  const { repo, home, label, port, run } = options;
  const paths = servicePaths(home, label);
  const failedBefore = existsSync(paths.held);
  if (failedBefore && !options.goOn) throw new Error(failedUpdate(paths));
  const copied = !existsSync(join(paths.data, 'hobo.sqlite'));
  if (copied) assertCanCopy(options);
  const taken = `port ${port} is in use by another program`;
  if (!isLoaded(options) && !(await portFree(port))) throw new Error(taken);
  if (run('npm', ['run', 'build'], repo).status !== 0) throw new Error('npm run build failed');
  const commit = run('git', ['rev-parse', '--short', 'HEAD'], repo).stdout.trim();
  const dirty = run('git', ['status', '--porcelain'], repo).stdout.trim() ? ' with changes' : '';

  if (copied) assertCanCopy(options);
  mkdirSync(paths.base, { recursive: true, mode: 0o700 });
  const next = `${paths.app}.next`;
  copyApp(repo, next, commit + dirty);
  const localConfig = join(repo, 'server/config.local.json');
  if (!existsSync(paths.config) && existsSync(localConfig)) {
    copyFileSync(localConfig, paths.config);
    chmodSync(paths.config, 0o600);
  }
  if (copied) copyData(options.from, paths.base, paths.data);

  const keep = !copied && !failedBefore;
  const holding = `${paths.held}.next`;
  let started = false;
  try {
    await stop(options);
    await eventually(options, () => portFree(port), taken);
    mkdirSync(paths.backups, { recursive: true, mode: 0o700 });
    if (keep) {
      rmSync(holding, { recursive: true, force: true });
      const parts = heldParts(holding);
      createBackup(paths.data, parts.backups, 1);
      if (existsSync(paths.app)) cpSync(paths.app, parts.app, { recursive: true });
      if (existsSync(paths.plist)) copyFileSync(paths.plist, parts.plist);
      renameSync(holding, paths.held);
    } else if (!copied) createBackup(paths.data, paths.backups, SNAPSHOTS);
    rmSync(paths.app, { recursive: true, force: true });
    renameSync(next, paths.app);
    mkdirSync(join(home, 'Library/LaunchAgents'), { recursive: true });
    writeFileSync(paths.plist, plistOf(options), { mode: 0o600 });
    await start(options, paths.plist);
    started = true;
    await answers(options);
  } catch (error) {
    const reason = (error as Error).message;
    const fail = (message: string) => new Error(message, { cause: error });
    rmSync(next, { recursive: true, force: true });
    rmSync(holding, { recursive: true, force: true });
    if (copied) {
      // A copy no one used: the next install takes it afresh from the original.
      await stop(options);
      for (const part of [paths.data, paths.app, paths.plist])
        rmSync(part, { recursive: true, force: true });
      throw fail(`${reason}. Nothing is installed; the original is unchanged. See ${paths.log}`);
    }
    if (failedBefore || started) throw fail(`${reason}.\n${failedUpdate(paths)}`);
    if (existsSync(paths.held)) {
      await putBack(options);
      release(paths);
    } else if (existsSync(paths.plist) && !isLoaded(options)) await start(options, paths.plist);
    if (!existsSync(paths.plist)) throw fail(`${reason}. Nothing is installed; the data is kept.`);
    await answers(options);
    throw fail(`${reason}. The update was not made; the previous version runs again.`);
  }
  if (existsSync(paths.held)) release(paths);
  // After a failed update the kept snapshot is the oldest: it stays until the next update succeeds.
  if (keep) pruneBackups(paths.backups, SNAPSHOTS);
  return { copied, counts: countData(paths.data) };
}

/** The program and agent file from before the update, started again; none if there was none. */
async function putBack(options: ServiceOptions): Promise<void> {
  const paths = servicePaths(options.home, options.label);
  const { app, plist } = heldParts(paths.held);
  rmSync(paths.app, { recursive: true, force: true });
  rmSync(paths.plist, { force: true });
  if (!existsSync(app) || !existsSync(plist)) return;
  cpSync(app, paths.app, { recursive: true });
  copyFileSync(plist, paths.plist);
  if (!isLoaded(options)) await start(options, paths.plist);
}

/** Back to the data and the version from before a failed update; the data as it is now is set aside, not deleted. */
export async function restoreService(
  options: ServiceOptions,
): Promise<{ aside: string; counts: DataCounts; running: boolean }> {
  const paths = servicePaths(options.home, options.label);
  const { snapshot } = heldParts(paths.held);
  if (!snapshot) throw new Error('there is no failed update to go back from');
  await stop(options);
  await eventually(options, () => portFree(options.port), `port ${options.port} is still in use`);
  const incoming = join(paths.base, 'incoming');
  rmSync(incoming, { recursive: true, force: true });
  restoreBackup(snapshot, incoming);
  chmodSync(incoming, 0o700);
  const aside = `${paths.data}.failed-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  if (existsSync(paths.data)) renameSync(paths.data, aside);
  renameSync(incoming, paths.data);
  await putBack(options);
  const running = existsSync(paths.plist);
  if (running) await answers(options);
  release(paths);
  return { aside, counts: countData(paths.data), running };
}

export async function serviceStatus(options: ServiceOptions): Promise<{
  loaded: boolean;
  running: boolean;
  build: string | null;
  counts: DataCounts | null;
}> {
  const paths = servicePaths(options.home, options.label);
  const build = join(paths.app, 'build.txt');
  const loaded = isLoaded(options);
  return {
    loaded,
    running: loaded && (await served(options.port)) !== undefined,
    build: existsSync(build) ? readFileSync(build, 'utf8') : null,
    counts: existsSync(join(paths.data, 'hobo.sqlite')) ? countData(paths.data) : null,
  };
}

/** Removes the service and its copy of the program. The data, its snapshots and the settings stay. */
export async function uninstallService(options: ServiceOptions): Promise<void> {
  const paths = servicePaths(options.home, options.label);
  await stop(options);
  rmSync(paths.plist, { force: true });
  rmSync(paths.app, { recursive: true, force: true });
}
