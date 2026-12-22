import { chmodSync, mkdirSync, rmSync } from 'node:fs';
import { access, copyFile, mkdir, readdir, rename, rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { createBackup } from './backup.ts';
import { sealBackup } from './seal.ts';

/** The solution's shared place for copies, one folder per project (owner 2026-12-14, fpvbuddy:F-016-T02). */
export const ICLOUD_FOLDER = 'Library/Mobile Documents/com~apple~CloudDocs/NERV-backups/hobo';
const KEEP = 7;
const STALE_MS = 48 * 3_600_000;
const EVERY_MS = 10 * 60_000;
const COPY = /^hobo-backup-(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z\.sqlite\.nbk$/;
const PARTIAL = '.partial-hobo-';

export interface CopyConfig {
  dataDir: string;
  /** Where the plain snapshot is made: private, on this Mac, gone after each run. */
  workDir: string;
  /** Where the encrypted copy goes; only its parent's existence shows that iCloud Drive is there. */
  copyDir: string;
  publicKey: string | null;
}

/** `warning` is set when the owner has no copy outside this Mac, or none from the last two days. */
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
  let problem: string | null = null;
  let running: Promise<void> | null = null;
  const clear = () => rmSync(workDir, { recursive: true, force: true });
  clear();

  const newest = async () => {
    const names = (await readFolder(copyDir)).filter((name) => COPY.test(name)).sort();
    lastCopy = names.length ? copyTime(names.at(-1)!) : null;
    return names;
  };

  const run = async () => {
    if (!publicKey) throw new Error('the backup key is not set');
    const parent = dirname(copyDir);
    if (!(await exists(dirname(parent)))) throw new Error('iCloud Drive is off on this Mac');
    if (!(await exists(parent))) throw new Error(`the folder ${parent} is missing`);
    await mkdir(copyDir, { recursive: true, mode: 0o700 });
    await newest();
    if (lastCopy && new Date(lastCopy) >= lastNight(now())) return;
    try {
      mkdirSync(workDir, { recursive: true });
      chmodSync(workDir, 0o700);
      const sealed = sealBackup(
        createBackup(dataDir, workDir, 1, now),
        join(workDir, 'encrypted'),
        publicKey,
      );
      for (const name of await readdir(copyDir))
        if (name.startsWith(PARTIAL)) await rm(join(copyDir, name));
      const partial = join(copyDir, PARTIAL + process.pid);
      await copyFile(sealed, partial);
      await rename(partial, join(copyDir, basename(sealed)));
    } finally {
      clear();
    }
    // Only Hobo's own copies, by their exact names, and only after a new one arrived.
    for (const old of (await newest()).slice(0, -KEEP)) await rm(join(copyDir, old));
  };

  const tick = (): Promise<void> =>
    (running ??= run()
      .then(
        () => (problem = null),
        (error: NodeJS.ErrnoException) => {
          if (['EPERM', 'EACCES'].includes(error.code ?? '')) {
            lastCopy = null;
            problem = 'macOS does not let Hobo use iCloud Drive: allow it in Privacy & Security';
          } else problem = error.message;
        },
      )
      .then(() => {
        running = null;
      }));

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
      const waited = running;
      let timer: NodeJS.Timeout | undefined;
      const held =
        waited !== null &&
        (await Promise.race([
          waited.then(() => false),
          new Promise<boolean>((done) => (timer = setTimeout(() => done(true), patienceMs))),
        ]));
      clearTimeout(timer);
      const reason = held
        ? 'the copy is still being made; if macOS asks whether node may use iCloud Drive, allow it'
        : (problem ?? 'nothing was copied since');
      if (!lastCopy) return { lastCopy, warning: `There is no copy outside this Mac: ${reason}.` };
      const stale = now().getTime() - Date.parse(lastCopy) > STALE_MS;
      return {
        lastCopy,
        warning: stale
          ? `The last copy outside this Mac is of ${lastCopy.slice(0, 10)}: ${reason}.`
          : null,
      };
    },
  };
}
