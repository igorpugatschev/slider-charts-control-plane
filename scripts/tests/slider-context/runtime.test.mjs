import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {ensureRuntime, withRuntime, existingClient} from '../../slider-context/runtime.mjs';

const scope = 'task:slider-diagram:920001';

test('runtime поднимает сервис, если его нет, и закрепляет service.json', async () => {
  const home = mkdtempSync(path.join(tmpdir(), 'slider-context-runtime-'));
  try {
    assert.equal(existingClient(home), null);
    const runtime = await ensureRuntime({home});
    assert.equal(runtime.status, 'STARTED');
    assert.equal(runtime.contract, 'slider-diagram-context-runtime-v1');
    const appended = await runtime.client.append({
      operationId: 'op-1', sessionId: 'sess-1', scopeId: scope,
      itemId: 'req-1', kind: 'requirement', provenance: 'test', content: 'через runtime', expectedRevision: 0
    });
    assert.equal(appended.ordinal, 1);
    await runtime.service.close();

    const second = await ensureRuntime({home});
    assert.equal(second.status, 'STARTED');
    assert.equal(second.health.items, 1);
    await second.service.close();
  } finally {
    rmSync(home, {recursive: true, force: true});
  }
});

test('runtime без запуска сообщает типизированный отказ вместо исключения сценария', async () => {
  const home = mkdtempSync(path.join(tmpdir(), 'slider-context-runtime-missing-'));
  try {
    await assert.rejects(() => ensureRuntime({home, start: false}), error => error.code === 'CONTEXT_SERVICE_NOT_RUNNING');
  } finally {
    rmSync(home, {recursive: true, force: true});
  }
});

test('withRuntime закрывает собственный сервис в finally', async () => {
  const home = mkdtempSync(path.join(tmpdir(), 'slider-context-runtime-finally-'));
  try {
    const health = await withRuntime({home}, async runtime => {
      assert.equal(runtime.status, 'STARTED');
      return runtime.client.health();
    });
    assert.equal(health.items, 0);
    // service.json остаётся после закрытия: runtime честно сообщает о недоступном сервисе,
    // а не выдаёт себя за запущенный.
    await assert.rejects(() => ensureRuntime({home, start: false}), error => error.code === 'CONTEXT_SERVICE_UNREACHABLE');
  } finally {
    rmSync(home, {recursive: true, force: true});
  }
});
