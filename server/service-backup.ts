import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { assertPublicKey } from './seal.ts';
import {
  answers,
  eventually,
  isLoaded,
  portFree,
  SERVICE_LABEL,
  servicePaths,
  start,
  stop,
  type ServiceOptions,
} from './service.ts';

/**
 * Saves the key the nightly copy is encrypted for and starts Hobo again, which makes the first copy at once. If Hobo
 * does not answer then, the settings from before come back (F-019-T04).
 */
export async function setBackupKey(options: ServiceOptions, publicKey: string): Promise<void> {
  if (options.label !== SERVICE_LABEL) throw new Error('a rehearsal makes no copies');
  assertPublicKey(publicKey);
  const paths = servicePaths(options.home, options.label);
  if (!isLoaded(options)) throw new Error('install the service first');
  // A version from before the copies would stop at this setting, and stay down.
  if (!readFileSync(paths.plist, 'utf8').includes('<key>HOBO_COPY_DIR</key>'))
    throw new Error(
      'the installed Hobo is older than the copies; update first: npm run service -- install',
    );
  const before = existsSync(paths.config) ? readFileSync(paths.config, 'utf8') : null;
  const config = JSON.parse(before ?? '{}') as Record<string, unknown>;
  const restartWith = async (settings: string | null) => {
    if (settings === null) rmSync(paths.config, { force: true });
    else {
      const next = `${paths.config}.next`;
      writeFileSync(next, settings, { mode: 0o600 });
      renameSync(next, paths.config);
    }
    await stop(options);
    await eventually(options, () => portFree(options.port), `port ${options.port} is still in use`);
    await start(options, paths.plist);
    await answers(options);
  };
  try {
    await restartWith(`${JSON.stringify({ ...config, backupPublicKey: publicKey }, null, 2)}\n`);
  } catch (error) {
    const back = await restartWith(before).then(
      () => 'and Hobo runs',
      () => 'but Hobo does not answer with them either: npm run service -- status',
    );
    throw new Error(
      `Hobo did not answer with the new settings (${(error as Error).message}); the old ones are back, ${back}. See ${paths.log}`,
      { cause: error },
    );
  }
}
