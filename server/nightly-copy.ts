import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, rmSync } from 'node:fs';
import { access, copyFile, mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { createBackup } from './backup.ts';
import { sealBackup } from './seal.ts';

/** The solution's shared place for copies (owner 2026-12-14, fpvbuddy:F-016-T02): a folder per project, in it one per installation. */
const ICLOUD_FOLDER = 'Library/Mobile Documents/com~apple~CloudDocs/NERV-backups/hobo';
const KEEP = 7;
const STALE_MS = 48 * 3_600_000;
const EVERY_MS = 10 * 60_000;
const COPY = /^hobo-backup-(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z\.sqlite\.nbk$/;
const PARTIAL = '.partial-hobo-';
/** A run that takes longer than this waits for something, most likely for the owner to answer macOS. */
const HELD_MS = 5 * 60_000;

/**
 * This Mac's and this user's own folder: every Mac of one iCloud account sees the same drive, and one must neither
 * count nor delete the copies of another.
 */
export function installationFolder(machine: string, home: string): string {
  return `mac-${createHash('sha256').update(`${machine}\n${home}`).digest('hex').slice(0, 8)}`;
}

/** Where this Mac's copies go in the user's iCloud Drive; `run` asks macOS which Mac this is. */
export function copyDirOf(
  home: string,
  run: (command: string, args: string[]) => { stdout: string },
): string {
  const { stdout } = run('ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice']);
  const machine = /"IOPlatformUUID" = "([^"]+)"/.exec(stdout)?.[1];
  if (!machine) throw new Error('macOS did not say which Mac this is (ioreg)');
  return join(home, ICLOUD_FOLDER, installationFolder(machine, home));
}

export interface CopyConfig {
  dataDir: string;
  /** Where the plain snapshot is made: private, on this Mac, gone after each run. */
  workDir: string;
  /** Where the encrypted copy goes: `<iCloud Drive>/NERV-backups/hobo/<installation>`. */
  copyDir: string;
  publicKey: string | null;
}

/** `warning` is set when there is no copy, none from the last two days, or something now keeps one from being made. */
export interface CopyStatus {
  lastCopy: string | null;
  warning: string | null;
}

const exists = (path: string) =>
  access(path).then(
    () => true,
    (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return false;
      throw error;
    },
  );

function copyTime(name: string): string | null {
  const m = COPY.exec(name);
  return m ? `${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z` : null;
}

/** The last 03:30, local time, before `now`. */
function lastNight(now: Date): Date {
  const night = new Date(now);
  night.setHours(3, 30, 0, 0);
  if (night > now) night.setDate(night.getDate() - 1);
  return night;
}

/**
 * One encrypted copy a night in iCloud Drive (F-019-T04), made by the service at its first chance after 03:30.
 * iCloud Drive is only reached asynchronously: macOS may hold a call back until the owner allows it, and Hobo
 * goes on answering meanwhile.
 */
export function nightlyCopy(
  config: CopyConfig,
  now = () => new Date(),
  { patienceMs = 1500, readFolder = (dir: string) => readdir(dir) } = {},
) {
  const { dataDir, workDir, copyDir, publicKey } = config;
  let lastCopy: string | null = null;
  /** Why the last run made no copy. What can be seen now, such as the drive being off, `look` says itself. */
  let problem: string | null = null;
  let running: { since: number; done: Promise<void> } | null = null;
  let looking: Promise<string | null> | null = null;
  const clear = () => rmSync(workDir, { recursive: true, force: true });
  clear();

  /** Throws when no copy can be made now, else gives this installation's good copies, the oldest first. */
  const copies = async (): Promise<string[]> => {
    if (!publicKey) throw new Error('the backup key is not set');
    const shared = dirname(dirname(copyDir));
    if (!(await exists(dirname(shared)))) throw new Error('iCloud Drive is off on this Mac');
    if (!(await exists(shared))) throw new Error(`the folder ${shared} is missing`);
    const names = (await exists(copyDir)) ? await readFolder(copyDir) : [];
    const good: string[] = [];
    // An empty file, or one from a clock that was wrong, is no copy; it is left alone.
    for (const name of names.sort()) {
      const time = copyTime(name);
      if (time && Date.parse(time) <= now().getTime() && (await stat(join(copyDir, name))).size > 0)
        good.push(name);
    }
    lastCopy = good.length ? copyTime(good.at(-1)!) : null;
    return good;
  };

  const run = async () => {
    try {
      await copies();
    } catch {
      return; // `status` looks again and says why
    }
    if (lastCopy && new Date(lastCopy) >= lastNight(now())) return;
    await mkdir(copyDir, { recursive: true, mode: 0o700 });
    try {
      mkdirSync(workDir, { recursive: true });
      chmodSync(workDir, 0o700);
      const sealed = sealBackup(
        createBackup(dataDir, workDir, 1, now),
        join(workDir, 'encrypted'),
        publicKey!,
      );
      for (const name of await readdir(copyDir))
        if (name.startsWith(PARTIAL)) await rm(join(copyDir, name));
      const partial = join(copyDir, PARTIAL + process.pid);
      await copyFile(sealed, partial);
      await rename(partial, join(copyDir, basename(sealed)));
    } finally {
      clear();
    }
    // Only this installation's good copies, by their exact names, and only after a new one arrived.
    for (const old of (await copies()).slice(0, -KEEP)) await rm(join(copyDir, old));
  };

  const reasonOf = (error: NodeJS.ErrnoException) =>
    ['EPERM', 'EACCES'].includes(error.code ?? '')
      ? 'macOS does not let Hobo use iCloud Drive: allow it in Privacy & Security'
      : error.message;

  const tick = (): Promise<void> => {
    running ??= {
      since: now().getTime(),
      done: run()
        .then(
          () => (problem = null),
          (error) => (problem = reasonOf(error)),
        )
        .then(() => {
          running = null;
        }),
    };
    return running.done;
  };

  /** What keeps a copy from being made now; one look at a time, since macOS may hold each one back. */
  const look = (): Promise<string | null> =>
    (looking ??= copies()
      .then(() => null, reasonOf)
      .finally(() => (looking = null)));

  /** `work`'s result, or undefined when it takes longer than `patienceMs`. */
  const soon = async <T>(work: Promise<T>): Promise<T | undefined> => {
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<undefined>((done) => {
      timer = setTimeout(() => done(undefined), patienceMs);
    });
    const result = await Promise.race([work, late]);
    clearTimeout(timer);
    return result;
  };

  return {
    tick,
    /** Runs now and every ten minutes, so a Mac that slept or a drive that was off catches up. */
    start(): () => void {
      void tick();
      const timer = setInterval(() => void tick(), EVERY_MS);
      timer.unref();
      return () => clearInterval(timer);
    },
    async status(): Promise<CopyStatus> {
      if (running) await soon(running.done);
      const old = () => !lastCopy || now().getTime() - Date.parse(lastCopy) > STALE_MS;
      let reason: string | null;
      if (running) {
        const held = old() || now().getTime() - running.since > HELD_MS;
        reason = held
          ? 'the copy is still being made; if macOS asks whether node may use iCloud Drive, allow it'
          : null;
      } else {
        const seen = await soon(look());
        reason =
          seen === undefined
            ? 'iCloud Drive does not answer; if macOS asks whether node may use it, allow it'
            : (seen ?? problem);
      }
      if (!lastCopy)
        return {
          lastCopy,
          warning: `No copy found in the iCloud Drive folder: ${reason ?? 'the next try is within ten minutes'}.`,
        };
      reason ??= old() ? 'nothing was copied since' : null;
      return {
        lastCopy,
        warning:
          reason &&
          `The last copy in the iCloud Drive folder is of ${lastCopy.slice(0, 10)}. Now: ${reason}.`,
      };
    },
  };
}
