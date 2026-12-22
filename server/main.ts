// The local service: `npm run server`. Settings in server/config.local.json (git-ignored; see config.example.json).
// The installed service (F-037) runs this file too, with HOBO_CONFIG_DIR and HOBO_PAGE_DIR set.
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { startServer } from './app.ts';
import { loadConfig } from './config.ts';
import { SERVICE_LABEL, servicePaths } from './service.ts';

const config = loadConfig(process.env['HOBO_CONFIG_DIR'] ?? import.meta.dirname);
const server = await startServer({ ...config, pageDir: process.env['HOBO_PAGE_DIR'] });
console.log(`Hobo server on ${server.url}, data in ${config.dataDir}`);
const installed = servicePaths(homedir(), SERVICE_LABEL);
if (existsSync(installed.plist) && config.dataDir !== installed.data)
  console.log(
    `Not your real trips: the Hobo service keeps them in ${installed.data}; changes made here stay in this copy.`,
  );
if (server.shareUrl) console.log(`Share page (read-only, for Funnel) on ${server.shareUrl}/s/`);
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => void server.close().then(() => process.exit(0)));
