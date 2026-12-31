import path from 'node:path';
import {statSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {BACKUP_FORMAT, BackupError, fileSha256, readBackupManifest} from './backup.mjs';

// verify только читает: исходный store и сервис не затрагиваются.
export async function verify({target} = {}) {
  if (!target) throw new BackupError('VERIFY_TARGET_REQUIRED', 'нужен каталог резервной копии');
  const manifest = readBackupManifest(target);
  const file = path.join(target, manifest.database.file);
  const problems = [];
  let byteSize = null;
  try {
    byteSize = statSync(file).size;
  } catch {
    problems.push('DATABASE_FILE_MISSING');
  }
  const sha256 = byteSize === null ? null : await fileSha256(file);
  if (byteSize !== null && sha256 !== manifest.database.sha256) problems.push('DATABASE_HASH_MISMATCH');
  if (byteSize !== null && byteSize !== manifest.database.byteSize) problems.push('DATABASE_SIZE_MISMATCH');

  let integrity = null;
  let counts = null;
  let storeId = null;
  let schemaVersion = null;
  if (byteSize !== null) {
    const db = new DatabaseSync(file, {readOnly: true});
    try {
      integrity = db.prepare('PRAGMA integrity_check').get()?.integrity_check ?? null;
      if (integrity !== 'ok') problems.push('INTEGRITY_CHECK_FAILED');
      schemaVersion = Number(db.prepare('PRAGMA user_version').get()?.user_version ?? 0);
      storeId = db.prepare("SELECT value FROM metadata WHERE key = 'store_id'").get()?.value ?? null;
      counts = {
        items: Number(db.prepare('SELECT COUNT(*) AS n FROM items').get().n),
        revisions: Number(db.prepare('SELECT COUNT(*) AS n FROM revisions').get().n),
        scopes: Number(db.prepare('SELECT COUNT(*) AS n FROM scopes').get().n),
        snapshots: Number(db.prepare('SELECT COUNT(*) AS n FROM snapshots').get().n),
        events: Number(db.prepare('SELECT COUNT(*) AS n FROM events').get().n)
      };
    } finally {
      db.close();
    }
    if (storeId !== manifest.storeId) problems.push('STORE_ID_MISMATCH');
    if (schemaVersion !== manifest.schemaVersion) problems.push('SCHEMA_VERSION_MISMATCH');
    for (const [key, expected] of Object.entries(manifest.counts ?? {})) {
      if (counts[key] !== expected) problems.push(`COUNT_MISMATCH_${key.toUpperCase()}`);
    }
  }

  return {
    format: manifest.format,
    storeId,
    schemaVersion,
    integrity,
    counts,
    sha256,
    byteSize,
    verified: problems.length === 0,
    problems
  };
}

export {BACKUP_FORMAT};
