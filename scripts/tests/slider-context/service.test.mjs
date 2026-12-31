import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {startService, MAX_BODY_BYTES} from '../../slider-context/service.mjs';
import {ContextClient, createClientFromHome} from '../../slider-context/client.mjs';

const scope = 'task:slider-diagram:900001';

async function withService(run) {
  const home = mkdtempSync(path.join(tmpdir(), 'slider-context-service-'));
  const service = await startService({home});
  try {
    await run({home, service, client: new ContextClient({url: service.url, token: service.token})});
  } finally {
    await service.close();
    rmSync(home, {recursive: true, force: true});
  }
}

test('сервис отдаёт health и создаёт access-token с правами 600', async () => {
  await withService(async ({home, client}) => {
    const health = await client.health();
    assert.equal(health.schemaVersion, 1);
    assert.equal(health.journalMode, 'wal');
    assert.equal(health.items, 0);
    if (process.platform !== 'win32') {
      assert.equal(statSync(path.join(home, 'access-token')).mode & 0o777, 0o600);
      assert.equal(statSync(home).mode & 0o777, 0o700);
    }
  });
});

test('через сервис выполняется append, snapshot и diff', async () => {
  await withService(async ({client}) => {
    const first = await client.append({
      operationId: 'op-1', sessionId: 'sess-1', scopeId: scope,
      itemId: 'req-1', kind: 'requirement', provenance: 'test', content: 'первое требование', expectedRevision: 0
    });
    assert.equal(first.ordinal, 1);
    assert.equal(first.replayed, false);

    const snapA = await client.snapshot({operationId: 'op-2', sessionId: 'sess-1', scopeId: scope, expectedRevision: 1});
    const second = await client.append({
      operationId: 'op-3', sessionId: 'sess-1', scopeId: scope,
      itemId: 'req-1', kind: 'requirement', provenance: 'test', content: 'уточнённое требование', expectedRevision: snapA.scopeRevision
    });
    const snapB = await client.snapshot({operationId: 'op-4', sessionId: 'sess-1', scopeId: scope, expectedRevision: second.scopeRevision});

    const diff = await client.diffSnapshots({fromSnapshotId: snapA.snapshotId, toSnapshotId: snapB.snapshotId});
    assert.deepEqual(diff.changedItemIds, ['req-1']);
    assert.equal(diff.hasChanges, true);

    const list = await client.listContext({scopeId: scope});
    assert.equal(list.revision, second.scopeRevision);
    assert.equal(list.items.length, 1);
  });
});

test('повтор operationId через сервис помечается replay и не создаёт ревизию', async () => {
  await withService(async ({client}) => {
    const params = {
      operationId: 'op-dup', sessionId: 'sess-1', scopeId: scope,
      itemId: 'req-1', kind: 'requirement', provenance: 'test', content: 'текст', expectedRevision: 0
    };
    const first = await client.append(params);
    const second = await client.append(params);
    assert.equal(second.revisionId, first.revisionId);
    assert.equal(second.replayed, true);
    const health = await client.health();
    assert.equal(health.revisions, 1);
  });
});

test('неверный токен отклоняется с кодом UNAUTHORIZED', async () => {
  await withService(async ({service}) => {
    const intruder = new ContextClient({url: service.url, token: 'f'.repeat(64)});
    await assert.rejects(() => intruder.health(), error => error.code === 'UNAUTHORIZED' && error.status === 401);
  });
});

test('неизвестная операция и слишком большое тело отклоняются', async () => {
  await withService(async ({service, client}) => {
    await assert.rejects(() => client.call('drop_everything', {}), error => error.code === 'UNKNOWN_OPERATION');

    const response = await fetch(service.url, {
      method: 'POST',
      headers: {authorization: `Bearer ${service.token}`, 'content-type': 'application/json'},
      body: JSON.stringify({operation: 'append', params: {padding: 'x'.repeat(MAX_BODY_BYTES)}})
    });
    assert.equal(response.status, 413);
    const payload = await response.json();
    assert.equal(payload.code, 'REQUEST_TOO_LARGE');
  });
});

test('клиент по service.json попадает в тот же store', async () => {
  await withService(async ({home, service, client}) => {
    await client.append({
      operationId: 'op-json', sessionId: 'sess-1', scopeId: scope,
      itemId: 'req-1', kind: 'requirement', provenance: 'test', content: 'из service.json', expectedRevision: 0
    });
    const restored = createClientFromHome(home);
    const health = await restored.health();
    assert.equal(health.storeId, (await client.health()).storeId);
    assert.equal(health.items, 1);
    assert.equal(service.url, `http://127.0.0.1:${service.port}/v1/context`);
  });
});

test('клиент отказывается от не-loopback адреса и без токена', () => {
  assert.throws(
    () => new ContextClient({url: 'http://example.com/v1/context', token: 'x'}),
    error => error.code === 'CLIENT_URL_NOT_LOOPBACK'
  );
  assert.throws(
    () => new ContextClient({url: 'http://127.0.0.1:1/v1/context'}),
    error => error.code === 'CLIENT_TOKEN_REQUIRED'
  );
});
