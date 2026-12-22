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
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as wait } from 'node:timers/promises';
import { createBackup } from './backup.ts';

/** The launchd service that keeps Hobo running on the Mac (F-037). Fixed, so NERV's address never changes. */
export const SERVICE_LABEL = 'com.voidbrain.hobo';
export const SERVICE_PORT = 4330;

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

export function servicePaths(home: string, label: string) {
  const base = join(home, '.hobo');
  return {
    base,
    app: join(base, 'app'),
    data: join(base, 'data'),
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

/** Tries again every quarter of a second, for 15 seconds: launchd answers before a change is complete. */
async function eventually(attempt: () => boolean | Promise<boolean>, failure: string) {
  for (let tries = 0; !(await attempt()); tries++) {
    if (tries === 60) throw new Error(failure);
    await wait(250);
  }
}

/** Unloads the service and waits until launchd has let go of it. */
async function stop(options: ServiceOptions): Promise<void> {
  if (!isLoaded(options)) return;
  options.run('launchctl', ['bootout', target(options.label)]);
  await eventually(() => !isLoaded(options), `launchd did not stop ${options.label}`);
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
function copyApp(repo: string, app: string, build: string): void {
  const next = `${app}.next`;
  rmSync(next, { recursive: true, force: true });
  const local = [join(repo, 'server/data'), join(repo, 'server/config.local.json')];
  for (const part of ['package.json', 'server', 'src/app/core', 'src/app/maps'])
    cpSync(join(repo, part), join(next, part), {
      recursive: true,
      filter: (file) => !local.includes(file) && !/\.(test|spec)\.ts$/.test(file),
    });
  cpSync(join(repo, 'dist/hobo/browser'), join(next, 'page'), { recursive: true });
  writeFileSync(join(next, 'build.txt'), build);
  rmSync(app, { recursive: true, force: true });
  renameSync(next, app);
}

/** Installs the service, or updates it to this checkout; the data is copied only when it has none yet. */
export async function installService(
  options: ServiceOptions,
): Promise<{ copied: boolean; counts: DataCounts }> {
  const { repo, home, label, port, run } = options;
  const paths = servicePaths(home, label);
  const copied = !existsSync(join(paths.data, 'hobo.sqlite'));
  if (copied) assertCanCopy(options);
  const taken = `port ${port} is in use by another program`;
  if (!isLoaded(options) && !(await portFree(port))) throw new Error(taken);
  if (run('npm', ['run', 'build'], repo).status !== 0) throw new Error('npm run build failed');
  const commit = run('git', ['rev-parse', '--short', 'HEAD'], repo).stdout.trim();
  const dirty = run('git', ['status', '--porcelain'], repo).stdout.trim() ? ' with changes' : '';

  await stop(options);
  await eventually(() => portFree(port), taken);
  mkdirSync(paths.base, { recursive: true, mode: 0o700 });
  if (copied) copyData(options.from, paths.base, paths.data);
  const localConfig = join(repo, 'server/config.local.json');
  if (!existsSync(paths.config) && existsSync(localConfig)) {
    copyFileSync(localConfig, paths.config);
    chmodSync(paths.config, 0o600);
  }
  copyApp(repo, paths.app, commit + dirty);
  mkdirSync(join(home, 'Library/LaunchAgents'), { recursive: true });
  writeFileSync(paths.plist, plistOf(options), { mode: 0o600 });

  const domain = `gui/${process.getuid!()}`;
  await eventually(
    () => run('launchctl', ['bootstrap', domain, paths.plist]).status === 0,
    `launchctl could not load ${paths.plist}: run the install again`,
  );
  await eventually(
    async () => (await served(port)) !== undefined,
    `the service does not answer: see ${paths.log}`,
  );
  return { copied, counts: countData(paths.data) };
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

/** Removes the service and its copy of the program. The data and the settings stay. */
export async function uninstallService(options: ServiceOptions): Promise<void> {
  const paths = servicePaths(options.home, options.label);
  await stop(options);
  rmSync(paths.plist, { force: true });
  rmSync(paths.app, { recursive: true, force: true });
}
