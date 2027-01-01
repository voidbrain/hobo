// `npm run service -- install [--from DATA_DIR] [--share-port N|off] | status | restore | keep | backup-key KEY | uninstall`, each with [--label L] [--port N] for a rehearsal.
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
  uninstallService,
  type ServiceOptions,
} from './service.ts';
import { setBackupKey } from './service-backup.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    from: { type: 'string' },
    label: { type: 'string' },
    port: { type: 'string' },
    'share-port': { type: 'string' },
  },
});
const portOf = (value: string | number, name: string) => {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > 65535)
    throw new Error(`${name} is 1 to 65535`);
  return number;
};
const port = portOf(values.port ?? SERVICE_PORT, '--port');
const share = values['share-port'];
if (share !== undefined && positionals[0] !== 'install')
  throw new Error('--share-port goes with install');
const options: ServiceOptions = {
  repo: join(import.meta.dirname, '..'),
  home: homedir(),
  from: values.from ? resolve(values.from) : loadConfig(import.meta.dirname).dataDir,
  label: values.label ?? SERVICE_LABEL,
  port,
  ...(share !== undefined && {
    sharePort: share === 'off' ? null : portOf(share, '--share-port'),
  }),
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
const sayShare = async () => {
  const { running, sharePort, shareMissing } = await serviceStatus(options);
  if (!running || sharePort === null) return;
  console.log(
    shareMissing
      ? `The share page is missing: Hobo cannot open port ${sharePort} (usually another program has it). Free that port, and the page is back within a minute; or do without it: npm run service -- install --share-port off
If Tailscale Funnel is on, turn it off until then, or visitors with a share link reach that other program: tailscale funnel --https=443 --set-path=/s off`
      : `Share page (read-only) on http://127.0.0.1:${sharePort}/s/`,
  );
};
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
    await sayShare();
  } else if (positionals[0] === 'status') {
    const status = await serviceStatus(options);
    console.log(
      status.running
        ? `Hobo is running: page ${url}, tools for NERV ${url}/mcp`
        : status.loaded
          ? `Hobo is installed but does not answer: see ${paths.log}`
          : 'The Hobo service is not installed.',
    );
    await sayShare();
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
