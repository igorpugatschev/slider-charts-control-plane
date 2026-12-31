import {copyFileSync, existsSync, mkdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {readBackupManifest} from './backup.mjs';
import {BackupError} from './backup.mjs';
import {defaultHome, openStore} from './store.mjs';
import {verify} from './verify.mjs';

// restore создаёт НОВЫЙ каталог памяти и никогда не перезаписывает существующий:
// клонирование поверх работающего store дало бы две несовместимые истории.
export async function restore({target, home} = {}) {
  if (!target) throw new BackupError('RESTORE_TARGET_REQUIRED', 'нужен каталог резервной копии');
  const destination = path.resolve(home ?? `${defaultHome()}-restored-${Date.now()}`);
  if (existsSync(destination)) {
    throw new BackupError('RESTORE_TARGET_EXISTS', `каталог уже существует: ${destination}`);
  }
  const check = await verify({target});
  if (!check.verified) throw new BackupError('RESTORE_BACKUP_INVALID', check.problems.join(','));

  const manifest = readBackupManifest(target);
  mkdirSync(destination, {recursive: false, mode: 0o700});
  copyFileSync(path.join(target, manifest.database.file), path.join(destination, 'context.sqlite3'));
  // Копия данных памяти не содержит токена доступа: он создаётся заново при первом старте сервиса.
  const marker = {
    restoredAt: new Date().toISOString(),
    fromBackup: path.resolve(target),
    originalStoreId: manifest.storeId,
    backupSha256: manifest.database.sha256,
    note: 'access-token намеренно не переносится'
  };
  writeFileSync(path.join(destination, 'restored-from.json'), JSON.stringify(marker, null, 2) + '\n', {mode: 0o600});

  const store = await openStore({home: destination});
  let health;
  try {
    health = store.health();
  } finally {
    store.close();
  }
  return {home: destination, backup: path.resolve(target), storeId: health.storeId, health, marker};
}
