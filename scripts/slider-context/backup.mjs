import {createHash} from 'node:crypto';
import {chmodSync, createReadStream, mkdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {DatabaseSync, backup as sqliteBackup} from 'node:sqlite';
import {databasePath, defaultHome, openStore} from './store.mjs';

export const BACKUP_MANIFEST = 'context-backup.json';
export const BACKUP_FORMAT = 'slider-diagram-context-backup-v1';

export class BackupError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'BackupError';
    this.code = code;
  }
}

export function fileSha256(file) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    createReadStream(file)
      .on('data', chunk => hash.update(chunk))
      .on('error', reject)
      .on('end', () => resolve(hash.digest('hex')));
  });
}

// SQLite backup учитывает WAL и даёт согласованный снимок без остановки сервиса.
// Токен доступа и service.json в backup не попадают: переносятся только данные памяти.
export async function backup({home = defaultHome(), target, label = null} = {}) {
  if (!target) throw new BackupError('BACKUP_TARGET_REQUIRED', 'нужен каталог назначения');
  mkdirSync(path.dirname(path.resolve(target)), {recursive: true, mode: 0o700});
  try {
    mkdirSync(target, {mode: 0o700});
  } catch (error) {
    if (error.code === 'EEXIST') throw new BackupError('BACKUP_TARGET_EXISTS', 'каталог резервной копии уже существует');
    throw error;
  }
  const store = await openStore({home});
  let health;
  try {
    health = store.health();
  } finally {
    store.close();
  }
  try {
    chmodSync(target, 0o700);
  } catch {
    // Windows ACL: отдельная проверка, chmod не фатален.
  }
  const file = path.join(target, 'context.sqlite3');
  const source = databasePath(home);
  const db = new DatabaseSync(source);
  try {
    await sqliteBackup(db, file);
  } finally {
    db.close();
  }
  try {
    chmodSync(file, 0o600);
  } catch {
    // см. выше
  }
  // Счётчики берутся из готового снимка: health исходника мог устареть за время копирования.
  const copied = new DatabaseSync(file, {readOnly: true});
  let counts, storeId, schemaVersion;
  try {
    storeId = copied.prepare("SELECT value FROM metadata WHERE key = 'store_id'").get().value;
    schemaVersion = Number(copied.prepare('PRAGMA user_version').get().user_version);
    counts = Object.fromEntries(['items', 'revisions', 'scopes', 'snapshots', 'events'].map(table =>
      [table, Number(copied.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n)]));
    if (storeId !== health.storeId) throw new BackupError('BACKUP_STORE_CHANGED', 'идентичность снимка не совпадает с исходником');
  } finally {
    copied.close();
  }
  const manifest = {
    format: BACKUP_FORMAT,
    createdAt: new Date().toISOString(),
    label,
    storeId,
    schemaVersion,
    counts,
    database: {file: 'context.sqlite3', byteSize: statSync(file).size, sha256: await fileSha256(file)},
    excludes: ['access-token', 'service.json', 'blobs/']
  };
  writeFileSync(path.join(target, BACKUP_MANIFEST), JSON.stringify(manifest, null, 2) + '\n', {mode: 0o600});
  return {target, manifest};
}

export function readBackupManifest(target) {
  const file = path.join(target, BACKUP_MANIFEST);
  let raw;
  try {
    raw = readFileSync(file, 'utf8');
  } catch {
    throw new BackupError('BACKUP_MANIFEST_MISSING', `нет ${BACKUP_MANIFEST}`);
  }
  let manifest;
  try {
    manifest = JSON.parse(raw);
  } catch {
    throw new BackupError('BACKUP_MANIFEST_INVALID', 'манифест резервной копии не JSON');
  }
  if (manifest?.format !== BACKUP_FORMAT) throw new BackupError('BACKUP_FORMAT_UNSUPPORTED', String(manifest?.format));
  return manifest;
}
