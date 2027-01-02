// What stands behind the rules of AGENTS.md (docs/rules-enforced.json, F-039-T04): each check refuses an invented breach.
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const node = process.execPath;

const run = (cwd: string, args: string[]) =>
  spawnSync(node, args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' },
  });
const put = (root: string, files: Record<string, string>) => {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
};

const CLEAN: Record<string, string> = {
  'tsconfig.json':
    '{ // comments are fine here\n "compilerOptions": { "strict": true },\n "angularCompilerOptions": { "strictTemplates": true } }',
  '.gitignore': '/dist\nserver/config.local.json\n.env\n',
  'src/app/app.routes.ts':
    "export const routes = [\n  { path: '', loadComponent: () => import('./pages/home/home').then((m) => m.Home) },\n  { path: '**', redirectTo: '' },\n];\n",
  'src/app/pages/home/home.ts': 'export class Home {}\n',
  'src/app/pages/home/home.spec.ts': 'export {};\n',
  'src/app/data/places-api.ts': "export const load = () => fetch('/api/places');\n",
  'src/app/maps/map-view.ts':
    "import * as L from 'leaflet';\nexport const tiles = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';\nexport { L };\n",
};

describe('the architecture and privacy checks refuse a breach (F-039-T04)', () => {
  let dir: string;
  beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'hobo-rules-'))));
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const boundaries = (files: Record<string, string> = {}) => {
    put(dir, { ...CLEAN, ...files });
    return run(repo, ['tools/check-boundaries.mjs', dir]);
  };
  const refuses = (files: Record<string, string>, message: RegExp) => {
    const result = boundaries(files);
    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stdout, message);
  };

  it('accepts a tree that keeps the boundaries', () => {
    const result = boundaries();
    assert.equal(result.status, 0, result.stdout);
  });

  it('refuses a provider host or leaflet outside server/ and src/app/maps/', () => {
    refuses(
      {
        'src/app/pages/home/home.ts':
          "export const url = 'https://nominatim.openstreetmap.org/search';\n",
      },
      /src\/app\/pages\/home\/home\.ts:1: a provider host/,
    );
    refuses(
      { 'src/app/core/geo.ts': "import * as L from 'leaflet';\nexport { L };\n" },
      /src\/app\/core\/geo\.ts:1: leaflet outside/,
    );
  });

  it('refuses an HTTP call outside src/app/data/ and src/app/maps/', () => {
    refuses(
      { 'src/app/pages/home/home.ts': "export const go = () => fetch('/api/places');\n" },
      /home\.ts:1: an HTTP call outside/,
    );
    refuses(
      {
        'src/app/core/api.ts':
          "import { HttpClient } from '@angular/common/http';\nexport type C = HttpClient;\n",
      },
      /core\/api\.ts:1: an HTTP call outside/,
    );
  });

  it('refuses a provider key in public/ or src/, and an unignored or tracked key file', () => {
    refuses(
      { 'public/config.js': "window.ORS_API_KEY = 'x';\n" },
      /public\/config\.js:1: a provider key/,
    );
    refuses(
      { 'src/app/data/keys.ts': "export const apiKey = 'abcdef0123456789abcdef';\n" },
      /keys\.ts:1: a provider key/,
    );
    refuses(
      { '.gitignore': '/dist\n.env\n' },
      /\.gitignore: server\/config\.local\.json is not git-ignored/,
    );
    put(dir, { ...CLEAN, 'server/config.local.json': '{}' });
    spawnSync('git', ['init', '-q'], { cwd: dir });
    spawnSync('git', ['add', '-f', 'server/config.local.json'], { cwd: dir });
    const tracked = run(repo, ['tools/check-boundaries.mjs', dir]);
    assert.equal(tracked.status, 1, tracked.stdout);
    assert.match(tracked.stdout, /server\/config\.local\.json: a key file is tracked by git/);
  });

  it('refuses a route that is not lazy, or whose page has no spec', () => {
    refuses(
      {
        'src/app/app.routes.ts':
          "import { Home } from './pages/home/home';\nexport const routes = [{ path: '', component: Home }];\n",
      },
      /app\.routes\.ts:2: a route with component/,
    );
    refuses(
      {
        'src/app/app.routes.ts':
          "export const routes = [{ path: 'x', loadComponent: () => import('./pages/x/x').then((m) => m.X) }];\n",
      },
      /\.\/pages\/x\/x has no spec beside it/,
    );
  });

  it('refuses a tsconfig.json without strict or strictTemplates', () => {
    refuses(
      { 'tsconfig.json': '{ "compilerOptions": {} }' },
      /compilerOptions\.strict must be true/,
    );
    refuses(
      { 'tsconfig.json': '{ "compilerOptions": { "strict": true } }' },
      /strictTemplates must be true/,
    );
  });

  it('keeps src/app/core/ free of the framework (check:conventions)', () => {
    for (const file of [
      'check-conventions.mjs',
      'convention-imports.mjs',
      'hand-built.mjs',
      'library-styles.mjs',
      'literal-colours.mjs',
    ])
      cpSync(join(repo, 'tools', file), join(dir, 'tools', file));
    symlinkSync(join(repo, 'node_modules'), join(dir, 'node_modules'));
    put(dir, {
      'package.json': '{ "dependencies": { "@angular/core": "22.0.0" } }',
      '.harness.json': JSON.stringify({
        conventions: { pureDirs: [['src/app/core/', ['signal', 'computed', 'untracked']]] },
      }),
      'src/app/core/total.ts':
        "import { signal } from '@angular/core';\nexport const total = signal(0);\n",
      'src/app/use.ts': "import { total } from './core/total';\nexport const used = total;\n",
    });
    const clean = run(dir, ['tools/check-conventions.mjs']);
    assert.equal(clean.status, 0, clean.stdout + clean.stderr);
    put(dir, {
      'src/app/core/bad.ts':
        "import { Component } from '@angular/core';\nexport const c = Component;\n",
    });
    const breach = run(dir, ['tools/check-conventions.mjs']);
    assert.equal(breach.status, 1, breach.stdout);
    assert.match(
      breach.stderr + breach.stdout,
      /src\/app\/core\/bad\.ts:1: src\/app\/core\/ stays plain TypeScript/,
    );
  });

  it('refuses a real place, an e-mail address and a private network address in a tracked file (check:private)', () => {
    // in pieces: this file is scanned too
    const at = [
      ['12', '3456'],
      ['23', '4567'],
    ].map((p) => p.join('.'));
    mkdirSync(join(dir, 'tools'), { recursive: true });
    cpSync(join(repo, 'tools/check-private.mjs'), join(dir, 'tools/check-private.mjs'));
    put(dir, {
      '.harness.json': JSON.stringify({
        private: { places: [{ name: 'Invented', lat: Number(at[0]), lng: Number(at[1]), km: 1 }] },
      }),
      'fixtures/ok.ts': `const at = { lat: ${at[0]}, lng: ${at[1]} };\n`,
    });
    const git = (...args: string[]) => spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
    git('init', '-q');
    git('add', '.');
    const clean = run(dir, ['tools/check-private.mjs']);
    assert.equal(clean.status, 0, clean.stdout);
    put(dir, {
      'fixtures/home.ts': `const home = { lat: ${['51', '5007'].join('.')}, lng: ${['-0', '1246'].join('.')} };\n// ${['owner', 'home.org'].join('@')} on ${['192', '168', '1', '20'].join('.')}\n`,
    });
    git('add', '.');
    const breach = run(dir, ['tools/check-private.mjs']);
    assert.equal(breach.status, 1, breach.stdout);
    assert.match(breach.stdout, /fixtures\/home\.ts:1: real place/);
    assert.match(breach.stdout, /fixtures\/home\.ts:2: e-mail address/);
    assert.match(breach.stdout, /fixtures\/home\.ts:2: private network address/);
    assert.doesNotMatch(breach.stdout, /51\.5007|192\.168/, 'a hit is named, never printed');
  });
});

describe('a test never makes a live call (F-039-T04)', () => {
  const guard = join(repo, 'server/no-live-fetch.ts');
  const call = (url: string) =>
    spawnSync(
      node,
      [
        '--import',
        guard,
        '--input-type=module',
        '-e',
        `await fetch(${JSON.stringify(url)}).catch((e) => console.log(String(e.message)))`,
      ],
      { encoding: 'utf8' },
    );

  it('makes global fetch refuse a host that is not this machine', () => {
    assert.match(
      call('https://api.heigit.org/v2/directions').stdout,
      /live network call refused in a test: api\.heigit\.org/,
    );
  });

  it('lets a call to a loopback address through to its own server', () => {
    const result = call('http://127.0.0.1:9/');
    assert.doesNotMatch(result.stdout, /live network call refused/);
  });

  it('is loaded by npm run test:server, so it holds in this very process', async () => {
    const scripts = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8')).scripts;
    assert.match(scripts['test:server'], /--import \.\/server\/no-live-fetch\.ts/);
    await assert.rejects(
      fetch('https://nominatim.openstreetmap.org/search'),
      /live network call refused/,
    );
  });
});
