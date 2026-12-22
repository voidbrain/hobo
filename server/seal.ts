import {
  createCipheriv,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
  type KeyObject,
} from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DEFAULT_KEEP } from './backup.ts';

// NERV's backup format (nerv src/offhost.ts, F-062-T03), so one backup key and `nerv backup decrypt` open both
// projects' copies: X25519 with a fresh key per copy, HKDF-SHA256, AES-256-GCM. A change there needs one here.
const MAGIC = Buffer.from('NERVBK1\n');
const INFO = 'nerv-backup-v1';
const SEALED = /^hobo-backup-.*\.sqlite\.nbk$/;

function publicKeyOf(text: string): KeyObject {
  try {
    const key = createPublicKey({ key: Buffer.from(text, 'base64'), format: 'der', type: 'spki' });
    if (key.asymmetricKeyType === 'x25519') return key;
  } catch {
    // refused below
  }
  throw new Error('not a backup public key: use the one `nerv backup keygen` printed');
}

function encrypt(plain: Buffer, recipient: KeyObject): Buffer {
  const raw = (key: KeyObject) => key.export({ format: 'der', type: 'spki' });
  const fresh = generateKeyPairSync('x25519');
  const ephemeral = raw(fresh.publicKey);
  const shared = diffieHellman({ privateKey: fresh.privateKey, publicKey: recipient });
  const salt = Buffer.concat([ephemeral, raw(recipient)]);
  const iv = randomBytes(12);
  const cipher = createCipheriv(
    'aes-256-gcm',
    Buffer.from(hkdfSync('sha256', shared, salt, INFO, 32)),
    iv,
  );
  cipher.setAAD(MAGIC);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  const length = Buffer.alloc(2);
  length.writeUInt16BE(ephemeral.length);
  return Buffer.concat([MAGIC, length, ephemeral, iv, cipher.getAuthTag(), body]);
}

/**
 * One encrypted file of a backup, `<backup>.sqlite.nbk` in `outDir`, for the holder of the private key; the newest
 * `keep` stay. The place images travel inside the SQLite file, because NERV's command opens exactly one database.
 */
export function sealBackup(
  backup: string,
  outDir: string,
  publicKey: string,
  keep = DEFAULT_KEEP,
): string {
  const recipient = publicKeyOf(publicKey);
  mkdirSync(outDir, { recursive: true, mode: 0o700 });
  const file = join(outDir, `${basename(backup)}.sqlite.nbk`);
  const partial = join(outDir, `.partial-${process.pid}`);
  try {
    copyFileSync(join(backup, 'hobo.sqlite'), partial);
    const db = new DatabaseSync(partial);
    try {
      db.exec('CREATE TABLE backup_images (name TEXT PRIMARY KEY, data BLOB NOT NULL) STRICT');
      const add = db.prepare('INSERT INTO backup_images VALUES (?, ?)');
      const images = join(backup, 'images');
      if (existsSync(images))
        for (const name of readdirSync(images)) add.run(name, readFileSync(join(images, name)));
    } finally {
      db.close();
    }
    writeFileSync(partial, encrypt(readFileSync(partial), recipient), { mode: 0o600 });
    renameSync(partial, file);
  } finally {
    rmSync(partial, { force: true });
  }
  const all = readdirSync(outDir)
    .filter((name) => SEALED.test(name))
    .sort();
  for (const old of all.slice(0, Math.max(0, all.length - keep))) rmSync(join(outDir, old));
  return file;
}
