import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {openStore, STAGE_OBLIGATIONS} from '../../slider-context/store.mjs';

const scope = 'task:slider-diagram:920001';

async function withStore(run) {
  const home = mkdtempSync(path.join(tmpdir(), 'slider-context-stage-'));
  const store = await openStore({home});
  try {
    await run({store, home});
  } finally {
    store.close();
    rmSync(home, {recursive: true, force: true});
  }
}

async function seeded(store) {
  const first = await store.append({
    operationId: 'op-1', sessionId: 's', scopeId: scope, itemId: 'sources', kind: 'collection',
    provenance: 'test', content: 'источники', expectedRevision: 0
  });
  return store.snapshot({operationId: 'op-2', sessionId: 's', scopeId: scope, expectedRevision: first.scopeRevision});
}

test('stage открывается на закреплённом снимке и перечисляется', async () => {
  await withStore(async ({store}) => {
    const snapshot = await seeded(store);
    const stage = await store.startStage({
      operationId: 'stage-1', sessionId: 's', scopeId: scope, snapshotId: snapshot.snapshotId, phase: 'context-review'
    });
    assert.equal(stage.status, 'RUNNING');
    assert.deepEqual(stage.obligations, STAGE_OBLIGATIONS['context-review']);
    const list = await store.listStages({scopeId: scope});
    assert.equal(list.stages.length, 1);
    assert.equal(list.stages[0].runId, stage.runId);
  });
});

test('неизвестная фаза и чужой снимок отклоняются', async () => {
  await withStore(async ({store}) => {
    const snapshot = await seeded(store);
    await assert.rejects(async () => store.startStage({operationId: 'a', sessionId: 's', scopeId: scope, snapshotId: snapshot.snapshotId, phase: 'deploy'}), /STAGE_PHASE_UNKNOWN/);
    await assert.rejects(async () => store.startStage({operationId: 'b', sessionId: 's', scopeId: 'task:slider-diagram:other', snapshotId: snapshot.snapshotId, phase: 'context-review'}), /SCOPE_MISMATCH/);
  });
});

test('checkpoint требует nextAction и закреплённые revision', async () => {
  await withStore(async ({store}) => {
    const snapshot = await seeded(store);
    const stage = await store.startStage({operationId: 's1', sessionId: 's', scopeId: scope, snapshotId: snapshot.snapshotId, phase: 'context-review'});
    await assert.rejects(async () => store.checkpointStage({operationId: 'c1', sessionId: 's', runId: stage.runId, candidate: {}, nextAction: ''}), /nextAction/);
    await assert.rejects(async () => store.checkpointStage({operationId: 'c2', sessionId: 's', runId: stage.runId, candidate: {}, nextAction: 'продолжить', evidence: [99999]}), /STAGE_EVIDENCE_NOT_PINNED/);
    const pinned = store.db.prepare('SELECT revision_id FROM snapshot_items WHERE snapshot_id = ?').get(snapshot.snapshotId).revision_id;
    const checkpoint = await store.checkpointStage({operationId: 'c3', sessionId: 's', runId: stage.runId, candidate: {}, nextAction: 'продолжить', evidence: [pinned]});
    assert.equal(checkpoint.evidenceCount, 1);
    assert.equal(checkpoint.nextAction, 'продолжить');
  });
});

test('complete требует выполненных obligations и не даёт PASS', async () => {
  await withStore(async ({store}) => {
    const snapshot = await seeded(store);
    const stage = await store.startStage({operationId: 's1', sessionId: 's', scopeId: scope, snapshotId: snapshot.snapshotId, phase: 'context-review'});
    await assert.rejects(async () => store.completeStage({operationId: 'x1', sessionId: 's', runId: stage.runId}), /STAGE_CHECKPOINT_MISSING/);
    await store.checkpointStage({operationId: 'c1', sessionId: 's', runId: stage.runId, candidate: {sourcesReviewed: true}, nextAction: 'собрать остальное'});
    await assert.rejects(async () => store.completeStage({operationId: 'x2', sessionId: 's', runId: stage.runId}), /STAGE_OBLIGATIONS_UNMET/);
    const candidate = Object.fromEntries(STAGE_OBLIGATIONS['context-review'].map(name => [name, true]));
    await store.checkpointStage({operationId: 'c2', sessionId: 's', runId: stage.runId, candidate, nextAction: 'завершить'});
    const completed = await store.completeStage({operationId: 'x3', sessionId: 's', runId: stage.runId});
    assert.equal(completed.status, 'COMPLETE');
    assert.equal('verdict' in completed, false);
    const stored = await store.getStage({runId: stage.runId});
    assert.equal(stored.status, 'COMPLETE');
    assert.equal(stored.nextAction, null);
  });
});

test('stop фиксирует статус, причину и trigger продолжения', async () => {
  await withStore(async ({store}) => {
    const snapshot = await seeded(store);
    const stage = await store.startStage({operationId: 's1', sessionId: 's', scopeId: scope, snapshotId: snapshot.snapshotId, phase: 'product-testing'});
    await assert.rejects(async () => store.stopStage({operationId: 'st0', sessionId: 's', runId: stage.runId, status: 'DONE', reason: 'r', resumeTrigger: 't'}), /STAGE_STOP_STATUS_INVALID/);
    await assert.rejects(async () => store.stopStage({operationId: 'st1', sessionId: 's', runId: stage.runId, status: 'BLOCKED', reason: 'нет доступа', resumeTrigger: ''}), /resumeTrigger/);
    const stopped = await store.stopStage({operationId: 'st2', sessionId: 's', runId: stage.runId, status: 'BLOCKED', reason: 'нет доступа', resumeTrigger: 'появится доступ к Р-7'});
    assert.equal(stopped.status, 'BLOCKED');
    const stored = await store.getStage({runId: stage.runId});
    assert.equal(stored.resumeTrigger, 'появится доступ к Р-7');
    await assert.rejects(async () => store.completeStage({operationId: 'x1', sessionId: 's', runId: stage.runId}), /STAGE_NOT_RUNNING/);
  });
});

test('повторный assessment не создаёт дубль ревизии', async () => {
  await withStore(async ({store}) => {
    const assessment = {contract: 'bitrix-source-assessment-v1', taskId: '920001', contextBasisId: 'b'.repeat(64), requirements: []};
    const first = await store.recordAssessment({operationId: 'ra-1', sessionId: 's', scopeId: scope, taskId: '920001', assessment, expectedRevision: 0});
    assert.equal(first.replayed, false);
    const second = await store.recordAssessment({operationId: 'ra-2', sessionId: 's', scopeId: scope, taskId: '920001', assessment, expectedRevision: first.scopeRevision});
    assert.equal(second.replayed, true);
    assert.equal(second.revisionId, first.revisionId);
    assert.equal(store.health().revisions, 1);

    const changed = {...assessment, contextBasisId: 'c'.repeat(64)};
    const third = await store.recordAssessment({operationId: 'ra-3', sessionId: 's', scopeId: scope, taskId: '920001', assessment: changed, expectedRevision: first.scopeRevision});
    assert.equal(third.replayed, false);
    assert.notEqual(third.revisionId, first.revisionId);
    assert.equal(store.health().revisions, 2);
  });
});
