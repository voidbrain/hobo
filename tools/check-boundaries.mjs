#!/usr/bin/env node
// Hobo's own architecture rules (AGENTS.md, "Architecture", "Adding things", "Known pitfalls", "Privacy"), each refused when
// breached. The proof is server/rules-enforced.test.ts, which runs this script over folders with an invented breach.
//   node tools/check-boundaries.mjs [root]
//   - providers and the map library: provider hosts and leaflet only in server/ and src/app/maps/
//   - data: HTTP calls from the app only in src/app/data/ and src/app/maps/
//   - keys: no provider key name or value in public/ or src/; server/config.local.json and .env git-ignored, not tracked
//   - pages: every route lazy (loadComponent) with a spec beside the component it loads
//   - strict: tsconfig.json keeps "strict" and "strictTemplates"
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative } from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';

const ts = createRequire(import.meta.url)('typescript');
const MAX_BYTES = 2 * 1024 * 1024;

const PROVIDER_HOSTS =
  /openrouteservice\.org|api\.heigit\.org|nominatim\.openstreetmap\.org|project-osrm\.org|tile\.openstreetmap\.org/;
const LEAFLET = /(?:from|import\()\s*['"]leaflet['"]/;
const HTTP_CALLS = /\bHttpClient\b|(?<![\w.])fetch\(|\bXMLHttpRequest\b/;
// the files outside data/ and maps/ that may call the server, each with its reason
const HTTP_ALLOWED = { 'src/app/app.ts': 'the heartbeat that tells server/app-health.ts the page is open' };
// a key read from the environment, or a literal one assigned to a name (the settings' name in a message is no key)
const KEY_NAMES = /\bHOBO_ORS_API_KEY\b|\bORS_API_KEY\b|\bapi[_-]?key["']?\s*[:=]\s*["'][\w-]{16,}["']/i;
const ORS_KEY_VALUE = /\b5b3ce3597851110001cf6248[0-9a-f]{24}\b/;
const IGNORED_SECRET_FILES = ['server/config.local.json', '.env'];

const walk = (dir, out = []) => {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules') continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (statSync(path).size <= MAX_BYTES) out.push(path);
  }
  return out;
};
const isText = (text) => !text.includes('\0');
const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/** Every breach under `root`, each as "<file>:<line>: <what>". */
export function boundaryProblems(root) {
  const problems = [];
  const rel = (file) => relative(root, file).split('\\').join('/');
  const found = (file, text, index, message) => problems.push(`${rel(file)}:${lineOf(text, index)}: ${message}`);
  const read = (file) => {
    const text = readFileSync(file, 'utf8');
    return isText(text) ? text : '';
  };

  // providers, the map library and HTTP stay where the architecture puts them (specs may name hosts to assert URLs)
  for (const file of walk(join(root, 'src/app'))) {
    const path = rel(file);
    if (!/\.(?:ts|html)$/.test(path) || path.endsWith('.spec.ts')) continue;
    const text = read(file);
    const inMaps = path.startsWith('src/app/maps/');
    const inData = path.startsWith('src/app/data/');
    if (!inMaps) {
      for (const m of text.matchAll(new RegExp(PROVIDER_HOSTS, 'g')))
        found(file, text, m.index, 'a provider host outside server/ and src/app/maps/: go through the provider adapter');
      const leaflet = text.match(LEAFLET);
      if (leaflet) found(file, text, leaflet.index, 'leaflet outside src/app/maps/: only the map component imports it');
    }
    if (!inMaps && !inData && !(path in HTTP_ALLOWED)) {
      const http = text.match(HTTP_CALLS);
      if (http) found(file, text, http.index, 'an HTTP call outside src/app/data/ and src/app/maps/: the app talks to the server only through them');
    }
  }

  // keys never reach the browser, and the files that hold them are never committed
  for (const file of [...walk(join(root, 'public')), ...walk(join(root, 'src'))]) {
    const text = read(file);
    for (const re of [KEY_NAMES, ORS_KEY_VALUE]) {
      const m = text.match(re);
      if (m) found(file, text, m.index, 'a provider key name or value in public/ or src/: keys live only in server/ config');
    }
  }
  const ignore = existsSync(join(root, '.gitignore'))
    ? read(join(root, '.gitignore'))
        .split('\n')
        .map((l) => l.trim().replace(/^\//, ''))
    : [];
  for (const file of IGNORED_SECRET_FILES)
    if (!ignore.includes(file)) problems.push(`.gitignore: ${file} is not git-ignored`);
  try {
    const tracked = execFileSync('git', ['-C', root, 'ls-files', '--', ...IGNORED_SECRET_FILES], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).split('\n');
    for (const file of tracked.filter(Boolean)) problems.push(`${file}: a key file is tracked by git`);
  } catch {
    /* not a git checkout: the ignore list above is all there is to read */
  }

  // pages: lazy routes, each with its spec
  const routes = join(root, 'src/app/app.routes.ts');
  if (existsSync(routes)) {
    const text = read(routes);
    const source = ts.createSourceFile(routes, text, ts.ScriptTarget.Latest, true);
    const visit = (node) => {
      if (ts.isObjectLiteralExpression(node) && node.properties.some((p) => p.name?.getText() === 'path')) {
        const props = new Map(node.properties.map((p) => [p.name?.getText(), p]));
        const at = node.getStart();
        if (props.has('component'))
          found(routes, text, at, 'a route with component: a page is a lazy route (loadComponent)');
        else if (!['loadComponent', 'loadChildren', 'redirectTo', 'children'].some((k) => props.has(k)))
          found(routes, text, at, 'a route that loads nothing');
        const load = props.get('loadComponent');
        const target = load?.getText().match(/import\(\s*'(\.[^']+)'\s*\)/)?.[1];
        if (load && !target) found(routes, text, at, 'loadComponent must import a file by its relative path');
        else if (target && !existsSync(join(root, 'src/app', `${target}.spec.ts`)))
          found(routes, text, at, `${target} has no spec beside it`);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }

  // strict stays on (Angular's generated tsconfig.json has neither)
  const tsconfig = join(root, 'tsconfig.json');
  if (existsSync(tsconfig)) {
    const config = ts.parseConfigFileTextToJson(tsconfig, read(tsconfig)).config ?? {};
    if (config.compilerOptions?.strict !== true) problems.push('tsconfig.json: compilerOptions.strict must be true');
    if (config.angularCompilerOptions?.strictTemplates !== true)
      problems.push('tsconfig.json: angularCompilerOptions.strictTemplates must be true');
  } else problems.push('tsconfig.json is missing');
  return problems;
}

const direct = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (direct) {
  const root = process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url));
  const problems = boundaryProblems(root);
  const say = (line) => process.stdout.write(`${line}\n`);
  for (const p of problems) say(p);
  say(problems.length ? `${problems.length} boundary problem(s).` : 'Architecture boundaries hold.');
  process.exitCode = problems.length ? 1 : 0;
}
