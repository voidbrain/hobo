import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const PREFIX = 'hobo-backup-';
export const DEFAULT_KEEP = 7;
/** How long a database that another program keeps to itself is waited for (B-018). */
export const LOCK_WAIT_MS = 10_000;
const SQLITE_BUSY = 5;

/**
 * One backup: a folder `hobo-backup-<time>` in `backupDir` holding a consistent SQLite snapshot
 * (`VACUUM INTO`, safe while the server runs) and a copy of the place images. Then only the
 * newest `keep` backups stay. Returns the new backup's folder.
 */
export function createBackup(
  dataDir: string,
  backupDir: string,
  keep = DEFAULT_KEEP,
  now = () => new Date(),
  lockWaitMs = LOCK_WAIT_MS,
): string {
  if (!Number.isInteger(keep) || keep < 1) {
    throw new Error('keep must be a whole number, at least 1');
  }
  const source = join(dataDir, 'hobo.sqlite');
  if (!existsSync(source)) throw new Error(`no database at ${source}`);

  const target = join(backupDir, PREFIX + now().toISOString().replace(/[:.]/g, '-'));
  if (existsSync(target)) throw new Error(`backup ${target} already exists`);
  // Written under a temporary name and renamed when complete: a failed run leaves no folder
  // that retention would count as a backup.
  const partial = join(backupDir, `.partial-${PREFIX}${process.pid}`);
  rmSync(partial, { recursive: true, force: true });
  mkdirSync(partial, { recursive: true });
  try {
    const db = new DatabaseSync(source, { readOnly: true, timeout: lockWaitMs });
    try {
      db.exec(`VACUUM INTO '${join(partial, 'hobo.sqlite').replaceAll("'", "''")}'`);
    } finally {
      db.close();
    }
    const images = join(dataDir, 'images');
    if (existsSync(images)) cpSync(images, join(partial, 'images'), { recursive: true });
    renameSync(partial, target);
  } catch (error) {
    rmSync(partial, { recursive: true, force: true });
    if ((error as { errcode?: number }).errcode === SQLITE_BUSY)
      throw new Error(
        `another program keeps ${source} locked for more than ${lockWaitMs / 1000} s: no backup was made; try again`,
        { cause: error },
      );
    throw error;
  }

  pruneBackups(backupDir, keep);
  return target;
}

/** Deletes all but the newest `keep` backups. */
export function pruneBackups(backupDir: string, keep: number): void {
  const all = readdirSync(backupDir)
    .filter((name) => name.startsWith(PREFIX))
    .sort();
  for (const old of all.slice(0, Math.max(0, all.length - keep))) {
    rmSync(join(backupDir, old), { recursive: true, force: true });
  }
}

/** Copies a backup (its folder, or the file `nerv backup decrypt` wrote) into `dataDir`, which must be missing or empty. */
export function restoreBackup(backup: string, dataDir: string): void {
  const isFile = existsSync(backup) && statSync(backup).isFile();
  if (!isFile && !existsSync(join(backup, 'hobo.sqlite')))
    throw new Error(`no backup at ${backup}`);
  if (existsSync(dataDir) && readdirSync(dataDir).length > 0) {
    throw new Error(`${dataDir} is not empty; restore into a clean folder`);
  }
  mkdirSync(dataDir, { recursive: true });
  if (isFile) openDecrypted(backup, dataDir);
  else cpSync(backup, dataDir, { recursive: true });
}

/** The database, and the images `sealBackup` put inside it, back as files. */
function openDecrypted(file: string, dataDir: string): void {
  const database = join(dataDir, 'hobo.sqlite');
  copyFileSync(file, database);
  const db = new DatabaseSync(database);
  try {
    const images = db.prepare('SELECT name, data FROM backup_images').all();
    if (images.length) mkdirSync(join(dataDir, 'images'));
    for (const image of images)
      writeFileSync(
        join(dataDir, 'images', basename(String(image['name']))),
        image['data'] as Uint8Array,
      );
    db.exec('DROP TABLE backup_images; VACUUM');
  } finally {
    db.close();
  }
}
