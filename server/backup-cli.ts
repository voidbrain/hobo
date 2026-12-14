// `npm run backup -- <backupDir> [--keep N]` snapshots the data folder;
// `npm run backup -- restore <backup> <cleanDataDir>` copies a backup back.
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createBackup, DEFAULT_KEEP, restoreBackup } from './backup.ts';
import { loadConfig } from './config.ts';

const args = process.argv.slice(2);
if (args[0] === 'restore' && args.length === 3) {
  restoreBackup(args[1]!, args[2]!);
  console.log(`Restored ${args[1]} into ${args[2]}`);
} else {
  const keepAt = args.indexOf('--keep');
  const keep = keepAt >= 0 ? Number(args[keepAt + 1]) : DEFAULT_KEEP;
  const backupDir = keepAt === 0 ? args[2] : args[0];
  if (!backupDir) {
    console.error('usage: backup <backupDir> [--keep N] | backup restore <backup> <dataDir>');
    process.exit(2);
  }
  const config = loadConfig(dirname(fileURLToPath(import.meta.url)));
  console.log(`Backup written to ${createBackup(config.dataDir, backupDir, keep)}`);
}
