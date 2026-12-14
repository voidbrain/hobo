import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const PREFIX = 'hobo-backup-';
export const DEFAULT_KEEP = 7;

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
): string {
  if (!Number.isInteger(keep) || keep < 1) {
    throw new Error('keep must be a whole number, at least 1');
  }
  const source = join(dataDir, 'hobo.sqlite');
  if (!existsSync(source)) throw new Error(`no database at ${source}`);

  const target = join(backupDir, PREFIX + now().toISOString().replace(/[:.]/g, '-'));
  if (existsSync(target)) throw new Error(`backup ${target} already exists`);
  mkdirSync(target, { recursive: true });

  const db = new DatabaseSync(source, { readOnly: true });
  try {
    db.exec(`VACUUM INTO '${join(target, 'hobo.sqlite').replaceAll("'", "''")}'`);
  } finally {
    db.close();
  }
  const images = join(dataDir, 'images');
  if (existsSync(images)) cpSync(images, join(target, 'images'), { recursive: true });

  const all = readdirSync(backupDir)
    .filter((name) => name.startsWith(PREFIX))
    .sort();
  for (const old of all.slice(0, Math.max(0, all.length - keep))) {
    rmSync(join(backupDir, old), { recursive: true, force: true });
  }
  return target;
}

/** Copies a backup folder into `dataDir`, which must not hold a database yet. */
export function restoreBackup(backup: string, dataDir: string): void {
  if (!existsSync(join(backup, 'hobo.sqlite'))) throw new Error(`no backup at ${backup}`);
  if (existsSync(join(dataDir, 'hobo.sqlite'))) {
    throw new Error(`${dataDir} already holds a database; restore into a clean folder`);
  }
  mkdirSync(dataDir, { recursive: true });
  cpSync(backup, dataDir, { recursive: true });
}
