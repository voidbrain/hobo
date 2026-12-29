// Two borders of docs/agents/areas.md: the core is plain TypeScript, and only the server knows a maps provider.
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const files = (pattern: string) => globSync(pattern).filter((f) => !f.endsWith('.spec.ts'));
const holding = (pattern: string, what: RegExp) =>
  files(pattern).filter((f) => what.test(readFileSync(f, 'utf8')));

test('src/app/core imports nothing of Angular and no component', () => {
  assert.ok(files('src/app/core/**/*.ts').length > 5, 'the folder is where it was');
  assert.deepEqual(
    holding('src/app/core/**/*.ts', /from '(?:@angular\/|@voidbrain\/bricks|rxjs)/),
    [],
  );
});

test('the page names no maps provider address and no key: the server calls them', () => {
  assert.ok(files('src/**/*.ts').length > 20, 'the folder is where it was');
  assert.deepEqual(
    holding(
      'src/**/*.{ts,html}',
      /api\.openrouteservice\.org|router\.project-osrm\.org|api[_-]?key\s*[:=]\s*['"]/i,
    ),
    [],
  );
  assert.deepEqual(holding('public/**/*.{js,json,html}', /openrouteservice|api[_-]?key/i), []);
});
