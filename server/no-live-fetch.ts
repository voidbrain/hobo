// Tests never make a live call (AGENTS.md, "Adding things", a provider): loaded before every server test file
// (`node --import`, npm run test:server), it makes global fetch refuse any host that is not this machine.
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
const realFetch = globalThis.fetch;

const addressOf = (input: Parameters<typeof fetch>[0]): URL =>
  new URL(
    typeof input === 'string' || input instanceof URL ? input : input.url,
    'http://localhost/',
  );

globalThis.fetch = (input, init) => {
  const url = addressOf(input);
  if (!LOOPBACK.has(url.hostname)) {
    return Promise.reject(
      new Error(`live network call refused in a test: ${url.hostname}; use a recorded fixture`),
    );
  }
  return realFetch(input, init);
};
