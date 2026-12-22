import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * One server per data folder: an open transaction on a small file beside the data. The system
 * releases it when the process ends, however it ends, so no stale lock is left.
 */
export function lockData(dataDir: string): DatabaseSync {
  const lock = new DatabaseSync(join(dataDir, 'server.lock'));
  try {
    lock.exec('BEGIN EXCLUSIVE');
  } catch (error) {
    lock.close();
    throw new Error(`another Hobo server uses ${dataDir}`, { cause: error });
  }
  return lock;
}

/** Whether no server has this data open. A server lets go of the lock last, after it has closed its database. */
export function dataFree(dataDir: string): boolean {
  if (!existsSync(dataDir)) return true;
  try {
    lockData(dataDir).close();
    return true;
  } catch {
    return false;
  }
}
