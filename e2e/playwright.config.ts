import { mkdtempSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/**
 * `npm run e2e`: starts the local server on a free port with a fresh data folder and `ng serve` on another, its
 * `/api` proxied to that server (e2e/proxy.conf.mjs), and runs the browser tests against them, headless. Workers load
 * this file again: the environment carries the ports and folder chosen by the first load.
 */
async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => resolve(typeof address === 'object' && address ? address.port : 0));
    });
  });
}

const apiPort = (process.env['HOBO_E2E_API_PORT'] ??= String(await freePort()));
const appPort = (process.env['HOBO_E2E_APP_PORT'] ??= String(await freePort()));
const dataDir = (process.env['HOBO_E2E_DATA'] ??= mkdtempSync(join(tmpdir(), 'hobo-e2e-')));
const root = join(import.meta.dirname, '..');
const baseURL = `http://127.0.0.1:${appPort}`;

export default defineConfig({
  testDir: '.',
  forbidOnly: !!process.env['CI'],
  retries: 0,
  reporter: [['list']],
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node server/main.ts',
      cwd: root,
      url: `http://127.0.0.1:${apiPort}/api/places`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: { HOBO_PORT: apiPort, HOBO_DATA_DIR: dataDir, HOBO_MAP_PROVIDER: 'osrm' },
    },
    {
      command: `npx ng serve --host 127.0.0.1 --port ${appPort} --proxy-config e2e/proxy.conf.mjs`,
      cwd: root,
      url: baseURL,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { HOBO_E2E_API_PORT: apiPort },
    },
  ],
});
