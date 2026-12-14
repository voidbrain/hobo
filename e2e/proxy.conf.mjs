// `ng serve` proxy for the browser tests: /api goes to the server playwright.config.ts started.
import { env } from 'node:process';

export default {
  '/api': { target: `http://127.0.0.1:${env['HOBO_E2E_API_PORT']}`, secure: false },
};
