// `ng serve` proxy for the browser tests: /api goes to the server playwright.config.ts started.
export default {
  '/api': { target: `http://127.0.0.1:${process.env['HOBO_E2E_API_PORT']}`, secure: false },
};
