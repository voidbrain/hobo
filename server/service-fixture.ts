// What the tests of the Hobo service share: a checkout with invented data, and a launchd that runs what the plist says.
import { strict as assert } from 'node:assert';
import { spawn, type ChildProcess } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from './app.ts';
import type { ServiceOptions } from './service.ts';

export const ROOT = join(import.meta.dirname, '..');
export const LABEL = 'com.example.hobo-test';
export const PAGE = '<!doctype html><title>Hobo</title><hobo-root></hobo-root>';

export async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((done) => probe.listen(0, '127.0.0.1', done));
  const { port } = probe.address() as AddressInfo;
  await new Promise((done) => probe.close(done));
  return port;
}

/** launchd for a test: `bootstrap` runs what the plist says, as launchd would, with nothing from this shell. */
export class FakeMac {
  child?: ChildProcess;
  label = '';
  commit = 'abc1234';
  fullCommit = '0123456789abcdef0123456789abcdef01234567';
  onBuild = () => {};
  readonly calls: string[] = [];
  holders = '';
  readonly run = (command: string, args: string[]) => {
    this.calls.push([command, ...args].join(' '));
    if (command === 'lsof') return { status: this.holders ? 0 : 1, stdout: this.holders };
    if (command === 'ioreg') return { status: 0, stdout: '"IOPlatformUUID" = "0000-INVENTED"' };
    if (command === 'git')
      return {
        status: 0,
        stdout:
          args[0] === 'status'
            ? ''
            : `${args.includes('--short') ? this.commit : this.fullCommit}\n`,
      };
    if (command === 'npm') {
      this.onBuild();
      return { status: 0, stdout: '' };
    }
    assert.equal(command, 'launchctl');
    if (args[0] === 'print')
      return this.child && args[1]!.endsWith(`/${this.label}`)
        ? { status: 0, stdout: `\tpid = ${this.child.pid}\n` }
        : { status: 113, stdout: '' };
    if (args[0] === 'bootout') {
      this.child?.kill();
      this.child = undefined;
      return { status: 0, stdout: '' };
    }
    const plist = readFileSync(args[2]!, 'utf8').replaceAll('&amp;', '&');
    const part = (key: string, tag: string) =>
      new RegExp(`<key>${key}</key>\\s*<${tag}>([\\s\\S]*?)</${tag}>`).exec(plist)![1]!;
    const strings = (xml: string) =>
      [...xml.matchAll(/<string>(.*?)<\/string>/g)].map((m) => m[1]!);
    const [node, ...program] = strings(part('ProgramArguments', 'array'));
    const env = part('EnvironmentVariables', 'dict');
    this.label = strings(plist.slice(plist.indexOf('<key>Label')))[0]!;
    const names = [...env.matchAll(/<key>(.*?)<\/key>/g)].map((m) => m[1]!);
    const values = strings(env);
    this.child = spawn(node!, program, {
      cwd: strings(plist.slice(plist.indexOf('WorkingDirectory')))[0]!,
      env: Object.fromEntries(names.map((name, i) => [name, values[i]!])),
      stdio: 'ignore',
    });
    return { status: 0, stdout: '' };
  };
}

export interface ServiceFixture {
  dir: string;
  repo: string;
  original: string;
  mac: FakeMac;
  options: ServiceOptions;
}

/** A checkout of this program in a temporary folder, with invented places, a trip and an image left in the write-ahead log. */
export async function serviceFixture(): Promise<ServiceFixture> {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'hobo-service-')));
  const repo = join(dir, 'checkout');
  const original = join(repo, 'server/data');
  for (const part of ['server', 'src/app/core', 'src/app/maps', 'package.json'])
    cpSync(join(ROOT, part), join(repo, part), {
      recursive: true,
      filter: (from) => !/\/server\/(data|config\.local\.json)$/.test(from),
    });
  mkdirSync(join(repo, 'dist/hobo/browser'), { recursive: true });
  writeFileSync(join(repo, 'dist/hobo/browser/index.html'), PAGE);
  writeFileSync(join(repo, 'dist/hobo/browser/main-1.js'), 'export {};');

  // Invented data, left in the write-ahead log as a server that was killed leaves it.
  const live = join(dir, 'live');
  const server = await startServer({ host: '127.0.0.1', port: 0, dataDir: live });
  for (const [path, body] of [
    ['places', { name: 'Old Lighthouse' }],
    ['places', { name: 'Fern Cafe' }],
    ['trips', { name: 'Coast Weekend', startDate: '2026-09-05', endDate: '2026-09-06' }],
  ] as const) {
    const res = await fetch(`${server.url}/api/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, 201, await res.clone().text());
  }
  mkdirSync(join(live, 'images'), { recursive: true });
  writeFileSync(join(live, 'images/a.png'), 'invented');
  cpSync(live, original, { recursive: true });
  await server.close();
  assert.ok(statSync(join(original, 'hobo.sqlite-wal')).size > 0, 'rows are in the log');

  const mac = new FakeMac();
  const options: ServiceOptions = {
    repo,
    home: join(dir, 'home & co'),
    from: original,
    label: LABEL,
    port: await freePort(),
    node: process.execPath,
    run: mac.run,
    patienceMs: 5000,
  };
  return { dir, repo, original, mac, options };
}
