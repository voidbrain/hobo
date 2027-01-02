// The local service: `npm run server`. Settings in server/config.local.json (git-ignored; see config.example.json).
// The installed service (F-037) runs this file too, with HOBO_CONFIG_DIR, HOBO_PAGE_DIR and HOBO_COPY_DIR set.
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { startServer } from './app.ts';
import { loadConfig } from './config.ts';
import { SERVICE_LABEL, servicePaths } from './service.ts';

const config = loadConfig(process.env['HOBO_CONFIG_DIR'] ?? import.meta.dirname);
const copyDir = process.env['HOBO_COPY_DIR'];
const server = await startServer({
  ...config,
  pageDir: process.env['HOBO_PAGE_DIR'],
  copy: copyDir
    ? {
        dataDir: config.dataDir,
        workDir: join(config.dataDir, '../copying'),
        copyDir,
        publicKey: config.backupPublicKey,
      }
    : undefined,
});
console.log(`Hobo server on ${server.url}, data in ${config.dataDir}`);
const installed = servicePaths(homedir(), SERVICE_LABEL);
if (existsSync(installed.plist) && config.dataDir !== installed.data)
  console.log(
    `Not your real trips: the Hobo service keeps them in ${installed.data}; changes made here stay in this copy.`,
  );
if (server.shareUrl) console.log(`Share page (read-only, for Funnel) on ${server.shareUrl}/s/`);
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => void server.close().then(() => process.exit(0)));
