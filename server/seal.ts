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
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// NERV's backup format (nerv src/offhost.ts, F-062-T03), so one backup key and `nerv backup decrypt` open both
// projects' copies: X25519 with a fresh key per copy, HKDF-SHA256, AES-256-GCM. A change there needs one here.
const MAGIC = Buffer.from('NERVBK1\n');
const INFO = 'nerv-backup-v1';

function publicKeyOf(text: string): KeyObject {
  try {
    const key = createPublicKey({ key: Buffer.from(text, 'base64'), format: 'der', type: 'spki' });
    if (key.asymmetricKeyType === 'x25519') return key;
  } catch {
    // not a key at all: refused below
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

/** NERV opens a copy as one buffer, which Node limits to 2 GB. */
const MAX_BYTES = 2_000_000_000;

/** Throws when `text` is not a key `nerv backup keygen` printed. */
export function assertPublicKey(text: string): void {
  publicKeyOf(text);
}

/**
 * One encrypted file of a backup, `<backup>.sqlite.nbk` in `outDir`, for the holder of the private key. The place
 * images travel inside the SQLite file, because NERV's command opens exactly one database. The plain file it
 * encrypts is made inside the backup's own folder, for the owner's eyes only.
 */
export function sealBackup(
  backup: string,
  outDir: string,
  publicKey: string,
  maxBytes = MAX_BYTES,
): string {
  const recipient = publicKeyOf(publicKey);
  const plain = join(backup, '.sealing');
  try {
    writeFileSync(plain, '', { mode: 0o600 });
    copyFileSync(join(backup, 'hobo.sqlite'), plain);
    chmodSync(plain, 0o600);
    const db = new DatabaseSync(plain);
    try {
      db.exec('CREATE TABLE backup_images (name TEXT PRIMARY KEY, data BLOB NOT NULL) STRICT');
      const add = db.prepare('INSERT INTO backup_images VALUES (?, ?)');
      const images = join(backup, 'images');
      if (existsSync(images))
        for (const name of readdirSync(images)) add.run(name, readFileSync(join(images, name)));
      if (db.prepare('PRAGMA integrity_check').get()?.['integrity_check'] !== 'ok')
        throw new Error('the snapshot failed its integrity check');
    } finally {
      db.close();
    }
    if (statSync(plain).size > maxBytes)
      throw new Error(
        'places and images are larger than 2 GB, more than `nerv backup decrypt` opens',
      );
    mkdirSync(outDir, { recursive: true, mode: 0o700 });
    const file = join(outDir, `${basename(backup)}.sqlite.nbk`);
    writeFileSync(file, encrypt(readFileSync(plain), recipient), { mode: 0o600 });
    return file;
  } finally {
    rmSync(plain, { force: true });
  }
}
