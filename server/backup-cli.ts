// `npm run backup -- <backupDir> [--keep N] [--encrypted DIR]` snapshots the data folder; with --encrypted also one
// file for HOBO_BACKUP_PUBLIC_KEY, the only thing that may leave the machine;
// `npm run backup -- restore <backup> <cleanDataDir>` copies a backup back.
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createBackup, DEFAULT_KEEP, restoreBackup } from './backup.ts';
import { loadConfig } from './config.ts';
import { sealBackup } from './seal.ts';

const args = process.argv.slice(2);
const usage = (): never => {
  console.error(
    'usage: backup <backupDir> [--keep N] [--encrypted DIR] | backup restore <backup> <dataDir>',
  );
  process.exit(2);
};
if (args[0] === 'restore') {
  if (args.length !== 3) usage();
  restoreBackup(args[1]!, args[2]!);
  console.log(`Restored ${args[1]} into ${args[2]}`);
} else {
  const rest = [...args];
  const option = (name: string) => {
    const at = rest.indexOf(name);
    return at >= 0 ? (rest.splice(at, 2)[1] ?? usage()) : undefined;
  };
  const encrypted = option('--encrypted');
  const keep = Number(option('--keep') ?? DEFAULT_KEEP);
  if (rest.length !== 1 || rest[0]!.startsWith('-')) usage();
  const config = loadConfig(dirname(fileURLToPath(import.meta.url)));
  const backup = createBackup(config.dataDir, rest[0]!, keep);
  console.log(`Backup written to ${backup}`);
  if (encrypted) {
    const key = process.env['HOBO_BACKUP_PUBLIC_KEY'] ?? '';
    console.log(`Encrypted copy: ${sealBackup(backup, encrypted, key, keep)}`);
  }
}
