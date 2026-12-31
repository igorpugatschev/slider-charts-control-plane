import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync, appendFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Worker} from 'node:worker_threads';
import {once} from 'node:events';
import path from 'node:path';
import {openStore, ContextStore} from '../../slider-context/store.mjs';
import {backup, BACKUP_MANIFEST} from '../../slider-context/backup.mjs';
import {verify} from '../../slider-context/verify.mjs';
import {restore} from '../../slider-context/restore.mjs';

const scope = 'task:slider-diagram:910001';

async function seed(home) {
  const store = await openStore({home});
  try {
    await store.append({operationId: 'op-1', sessionId: 'sess-1', scopeId: scope, itemId: 'req-1', kind: 'requirement', provenance: 'test', content: 'требование 1', expectedRevision: 0});
    await store.append({operationId: 'op-2', sessionId: 'sess-1', scopeId: scope, itemId: 'req-2', kind: 'requirement', provenance: 'test', content: 'требование 2', expectedRevision: 1});
    await store.snapshot({operationId: 'op-3', sessionId: 'sess-1', scopeId: scope, expectedRevision: 2});
    return store.health();
  } finally {
    store.close();
  }
}

async function withDirs(run) {
  const testRoot = fileURLToPath(new URL('../../../.reports/slider-context/tests/', import.meta.url));
  mkdirSync(testRoot, {recursive: true});
  const base = mkdtempSync(path.join(testRoot, 'backup-'));
  try {
    await run({base, home: path.join(base, 'home'), backupDir: path.join(base, 'backup')});
  } finally {
    rmSync(base, {recursive: true, force: true});
  }
}

test('backup создаёт манифест и проверяемую копию без секретов', async () => {
  await withDirs(async ({home, backupDir}) => {
    const health = await seed(home);
    const result = await backup({home, target: backupDir, label: 'unit'});
    assert.equal(result.manifest.format, 'slider-diagram-context-backup-v1');
    assert.equal(result.manifest.storeId, health.storeId);
    assert.equal(result.manifest.counts.items, 2);
    assert.deepEqual(result.manifest.excludes, ['access-token', 'service.json', 'blobs/']);
    assert.equal(existsSync(path.join(backupDir, 'access-token')), false);
    assert.equal(existsSync(path.join(backupDir, 'service.json')), false);
    if (process.platform !== 'win32') assert.equal(statSync(path.join(backupDir, 'context.sqlite3')).mode & 0o777, 0o600);
    const manifestOnDisk = JSON.parse(readFileSync(path.join(backupDir, BACKUP_MANIFEST), 'utf8'));
    assert.equal(manifestOnDisk.label, 'unit');
  });
});

test('verify подтверждает целостность и совпадение счётчиков', async () => {
  await withDirs(async ({home, backupDir}) => {
    await seed(home);
    await backup({home, target: backupDir});
    const result = await verify({target: backupDir});
    assert.equal(result.verified, true);
    assert.deepEqual(result.problems, []);
    assert.equal(result.integrity, 'ok');
    assert.equal(result.counts.revisions, 2);
    assert.equal(result.counts.snapshots, 1);
  });
});

test('verify обнаруживает изменённый файл копии', async () => {
  await withDirs(async ({home, backupDir}) => {
    await seed(home);
    await backup({home, target: backupDir});
    appendFileSync(path.join(backupDir, 'context.sqlite3'), Buffer.from('tampered'));
    const result = await verify({target: backupDir});
    assert.equal(result.verified, false);
    assert.ok(result.problems.includes('DATABASE_HASH_MISMATCH'));
  });
});

test('verify обнаруживает подменённый манифест и отсутствие базы', async () => {
  await withDirs(async ({home, backupDir}) => {
    await seed(home);
    await backup({home, target: backupDir});
    const manifestPath = path.join(backupDir, BACKUP_MANIFEST);
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    manifest.counts.items = 99;
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    const result = await verify({target: backupDir});
    assert.equal(result.verified, false);
    assert.ok(result.problems.includes('COUNT_MISMATCH_ITEMS'));

    rmSync(path.join(backupDir, 'context.sqlite3'));
    const missing = await verify({target: backupDir});
    assert.ok(missing.problems.includes('DATABASE_FILE_MISSING'));
  });
});

test('restore создаёт новый каталог с тем же содержимым и без токена', async () => {
  await withDirs(async ({home, backupDir, base}) => {
    const health = await seed(home);
    await backup({home, target: backupDir});
    const restoredHome = path.join(base, 'restored');
    const result = await restore({target: backupDir, home: restoredHome});
    assert.equal(result.storeId, health.storeId);
    assert.equal(result.health.items, 2);
    assert.equal(result.health.revisions, 2);
    assert.equal(result.health.snapshots, 1);
    assert.equal(existsSync(path.join(restoredHome, 'access-token')), false);
    const marker = JSON.parse(readFileSync(path.join(restoredHome, 'restored-from.json'), 'utf8'));
    assert.equal(marker.originalStoreId, health.storeId);

    const store = await openStore({home: restoredHome});
    try {
      const list = await store.listContext({scopeId: scope});
      assert.equal(list.items.length, 2);
    } finally {
      store.close();
    }
  });
});

test('restore отказывается писать в существующий каталог', async () => {
  await withDirs(async ({home, backupDir, base}) => {
    await seed(home);
    await backup({home, target: backupDir});
    const occupied = path.join(base, 'occupied');
    await openStore({home: occupied}).then(store => store.close());
    await assert.rejects(() => restore({target: backupDir, home: occupied}), error => error.code === 'RESTORE_TARGET_EXISTS');
  });
});

test('restore отклоняет повреждённую копию до создания каталога', async () => {
  await withDirs(async ({home, backupDir, base}) => {
    await seed(home);
    await backup({home, target: backupDir});
    appendFileSync(path.join(backupDir, 'context.sqlite3'), Buffer.from('tampered'));
    const destination = path.join(base, 'rejected');
    await assert.rejects(() => restore({target: backupDir, home: destination}), error => error.code === 'RESTORE_BACKUP_INVALID');
    assert.equal(existsSync(destination), false);
  });
});

test('backup при записи Worker через отдельное соединение содержит согласованный снимок', {timeout: 15000}, async () => {
  await withDirs(async ({home, backupDir}) => {
    await seed(home);
    const buffer = new SharedArrayBuffer(4), signal = new Int32Array(buffer);
    const worker = new Worker(new URL('./helpers/backup-writer.mjs', import.meta.url),
      {workerData: {home, scope, revision: 2, signal: buffer}});
    const exited = once(worker, 'exit');
    // Обработчик регистрируется заранее, чтобы ошибка worker не стала unhandled rejection.
    exited.catch(() => {});
    const originalHealth = ContextStore.prototype.health;
    let started = false, result;
    try {
      assert.deepEqual(await once(worker, 'message'), ['READY']);
      ContextStore.prototype.health = function () {
        const beforeCommit = originalHealth.call(this);
        if (!started) {
          started = true;
          worker.postMessage('START');
          Atomics.wait(signal, 0, 0, 5000);
          assert.ok(Atomics.load(signal, 0) > 0, 'worker должен commit между health и копированием');
        }
        return beforeCommit;
      };
      result = await backup({home, target: backupDir});
      assert.equal((await exited)[0], 0);
    } finally {
      ContextStore.prototype.health = originalHealth;
      await worker.terminate();
    }
    const check = await verify({target: backupDir});
    assert.equal(check.verified, true, check.problems.join(','));
    assert.equal(Atomics.load(signal, 0), 40);
    assert.ok(result.manifest.counts.revisions >= 3);
  });
});

test('manifest описывает копию, а не health до конкурентного commit', async () => {
  await withDirs(async ({home, backupDir}) => {
    await seed(home);
    const writer = await openStore({home});
    const originalHealth = ContextStore.prototype.health;
    let committed = false;
    ContextStore.prototype.health = function () {
      const beforeCommit = originalHealth.call(this);
      if (!committed && this !== writer) {
        committed = true;
        writer.append({operationId: 'between-health-and-copy', sessionId: 'writer', scopeId: scope,
          itemId: 'concurrent', kind: 'requirement', provenance: 'test', content: 'конкурентный commit', expectedRevision: 2});
      }
      return beforeCommit;
    };
    try {
      await backup({home, target: backupDir});
    } finally {
      ContextStore.prototype.health = originalHealth;
      writer.close();
    }
    const result = await verify({target: backupDir});
    assert.equal(committed, true);
    assert.equal(result.verified, true, result.problems.join(','));
  });
});

test('backup не перезаписывает существующий target и не скрывает ошибку копированием файла', async () => {
  await withDirs(async ({home, backupDir}) => {
    await seed(home);
    await backup({home, target: backupDir});
    const before = readFileSync(path.join(backupDir, 'context.sqlite3'));
    await assert.rejects(() => backup({home, target: backupDir}), error => error.code === 'BACKUP_TARGET_EXISTS');
    assert.deepEqual(readFileSync(path.join(backupDir, 'context.sqlite3')), before);
    assert.equal((await verify({target: backupDir})).verified, true);
  });
});
