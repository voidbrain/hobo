// `npm run service -- install [--from DATA_DIR] | status | restore | keep | backup-key KEY | uninstall`, each with [--label L] [--port N] for a rehearsal.
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { loadConfig } from './config.ts';
import type { CopyStatus } from './nightly-copy.ts';
import {
  installService,
  keepUpdate,
  listCounts as list,
  lostMessage,
  restoreService,
  SERVICE_LABEL,
  SERVICE_PORT,
  servicePaths,
  serviceStatus,
  setBackupKey,
  uninstallService,
  type ServiceOptions,
} from './service.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    from: { type: 'string' },
    label: { type: 'string' },
    port: { type: 'string' },
  },
});
const port = Number(values.port ?? SERVICE_PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('--port is 1 to 65535');
const options: ServiceOptions = {
  repo: join(import.meta.dirname, '..'),
  home: homedir(),
  from: values.from ? resolve(values.from) : loadConfig(import.meta.dirname).dataDir,
  label: values.label ?? SERVICE_LABEL,
  port,
  node: process.execPath,
  patienceMs: 60_000,
  run: (command, args, cwd) => {
    const done = spawnSync(command, args, { cwd, encoding: 'utf8' });
    if (done.error) throw done.error;
    if (command === 'npm' && done.status) console.error(done.stdout + done.stderr);
    return { status: done.status, stdout: done.stdout };
  },
};
const paths = servicePaths(options.home, options.label);
const url = `http://127.0.0.1:${port}`;

const printBackup = (backup: CopyStatus | null) => {
  if (backup?.warning) console.log(`WARNING: ${backup.warning}`);
  else if (backup)
    console.log(`Last copy in the iCloud Drive folder: ${backup.lastCopy}, encrypted.`);
};

try {
  if (process.platform !== 'darwin') throw new Error('the service needs macOS (launchd)');
  if (positionals.length !== (positionals[0] === 'backup-key' ? 2 : 1))
    throw new Error(
      'usage: service install | status | restore | keep | backup-key KEY | uninstall',
    );
  if (positionals[0] === 'install') {
    const { copied, counts } = await installService(options);
    console.log(
      copied
        ? `Copied ${list(counts)} from ${options.from} to ${paths.data}; the original is unchanged.`
        : `Kept the service's data: ${list(counts)} in ${paths.data}.`,
    );
    console.log(`Hobo is running: page ${url}, tools for NERV ${url}/mcp`);
  } else if (positionals[0] === 'status') {
    const status = await serviceStatus(options);
    console.log(
      status.running
        ? `Hobo is running: page ${url}, tools for NERV ${url}/mcp`
        : status.loaded
          ? `Hobo is installed but does not answer: see ${paths.log}`
          : 'The Hobo service is not installed.',
    );
    if (status.build) console.log(`Build ${status.build}`);
    if (status.counts) console.log(`Data: ${list(status.counts)} in ${paths.data}`);
    printBackup(status.backup);
    if (status.held && !status.loaded)
      console.log('An update or a restore is not finished. Go on: npm run service -- restore');
    if (status.lost) console.log(lostMessage(status.lost));
    if (!status.running || status.lost) process.exitCode = 1;
  } else if (positionals[0] === 'restore') {
    const { counts, running, aside, replaced } = await restoreService(options);
    console.log(`Back to the data from before the update: ${list(counts)} in ${paths.data}.`);
    if (aside)
      console.log(
        `The data it replaced: ${replaced ? list(replaced) : 'not readable'}, kept in ${aside}. Anything you added since the update is only there.`,
      );
    console.log(
      running
        ? `Hobo is running: page ${url}, tools for NERV ${url}/mcp`
        : 'Hobo is not installed.',
    );
  } else if (positionals[0] === 'keep') {
    await keepUpdate(options);
    console.log(`The update is kept. The data from before it stays in ${paths.backups}.`);
  } else if (positionals[0] === 'backup-key') {
    await setBackupKey(options, positionals[1]!);
    printBackup((await serviceStatus(options)).backup);
  } else if (positionals[0] === 'uninstall') {
    await uninstallService(options);
    console.log(`The Hobo service is removed. Its data stays in ${paths.data}.`);
  } else
    throw new Error(
      'usage: service install | status | restore | keep | backup-key KEY | uninstall',
    );
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
