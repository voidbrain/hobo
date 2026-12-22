import { strict as assert } from 'node:assert';
import {
  createDecipheriv,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
} from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { startServer } from './app.ts';
import { createBackup, restoreBackup } from './backup.ts';
import { sealBackup } from './seal.ts';

const owner = generateKeyPairSync('x25519');
const publicKey = owner.publicKey.export({ format: 'der', type: 'spki' }).toString('base64');

/** NERV's `nerv backup decrypt` (nerv src/offhost.ts, format NERVBK1), written again from its layout. */
function decryptAsNerv(data: Buffer): Buffer {
  const magic = Buffer.from('NERVBK1\n');
  assert.deepEqual(data.subarray(0, 8), magic);
  const n = data.readUInt16BE(8);
  const ephemeral = data.subarray(10, 10 + n);
  const [iv, tag, body] = [
    data.subarray(10 + n, 22 + n),
    data.subarray(22 + n, 38 + n),
    data.subarray(38 + n),
  ];
  const shared = diffieHellman({
    privateKey: owner.privateKey,
    publicKey: createPublicKey({ key: ephemeral, format: 'der', type: 'spki' }),
  });
  const salt = Buffer.concat([ephemeral, Buffer.from(publicKey, 'base64')]);
  const key = Buffer.from(hkdfSync('sha256', shared, salt, 'nerv-backup-v1', 32));
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(magic);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]);
}

describe('the encrypted copy (F-019-T04)', () => {
  let root: string;
  let data: string;
  let backup: string;
  beforeEach(async () => {
    root = mkdtempSync(join(tmpdir(), 'hobo-seal-'));
    data = join(root, 'data');
    const server = await startServer({ host: '127.0.0.1', port: 0, dataDir: data });
    try {
      const res = await fetch(`${server.url}/api/places`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Invented Ridge' }),
      });
      assert.equal(res.status, 201);
    } finally {
      await server.close();
    }
    mkdirSync(join(data, 'images'), { recursive: true });
    writeFileSync(join(data, 'images/a.png'), 'invented image bytes');
    backup = createBackup(data, join(root, 'backups'));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('holds places and images, readable only with the private key, and restores through NERV', async () => {
    const out = join(root, 'encrypted');
    const file = sealBackup(backup, out, publicKey);
    assert.deepEqual(readdirSync(out), [file.slice(out.length + 1)]);
    assert.match(file, /hobo-backup-.*\.sqlite\.nbk$/);
    const sealed = readFileSync(file);
    for (const text of ['Invented Ridge', 'invented image bytes', 'SQLite format'])
      assert.ok(!sealed.includes(text), text);
    assert.throws(() => decryptAsNerv(Buffer.concat([sealed.subarray(0, -1), Buffer.from('x')])));

    const opened = join(root, 'opened.sqlite');
    writeFileSync(opened, decryptAsNerv(sealed));
    const restored = join(root, 'restored');
    restoreBackup(opened, restored);
    assert.equal(readFileSync(join(restored, 'images/a.png'), 'utf8'), 'invented image bytes');
    const server = await startServer({ host: '127.0.0.1', port: 0, dataDir: restored });
    try {
      const places = (await (await fetch(`${server.url}/api/places`)).json()) as { name: string }[];
      assert.deepEqual(
        places.map((p) => p.name),
        ['Invented Ridge'],
      );
    } finally {
      await server.close();
    }
  });

  it('keeps the newest encrypted copies, and refuses a wrong key with nothing written', () => {
    const out = join(root, 'encrypted');
    mkdirSync(out);
    for (const year of [2020, 2021]) writeFileSync(join(out, `hobo-backup-${year}.sqlite.nbk`), '');
    sealBackup(backup, out, publicKey, 2);
    assert.equal(readdirSync(out).length, 2);
    assert.ok(!existsSync(join(out, 'hobo-backup-2020.sqlite.nbk')));
    assert.throws(() => sealBackup(backup, join(root, 'other'), 'not a key'), /public key/);
    assert.ok(!existsSync(join(root, 'other')));
  });
});
