import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyApprovalFreshness, APPROVAL_FRESHNESS} from '../../desktop-qa/state-v3.mjs';

const basis = 'a'.repeat(64);

function state(patch = {}) {
  return {
    taskId: '930001',
    contextReview: {
      contextBasisId: basis,
      assessmentRevisionId: 42,
      approval: {status: 'APPROVED', basisId: basis},
      ...patch
    }
  };
}

const clientWith = basisId => ({read: async () => ({text: JSON.stringify({contextBasisId: basisId})})});

test('approval актуален, когда базис в памяти совпадает', async () => {
  const result = await verifyApprovalFreshness(state(), {client: clientWith(basis)});
  assert.deepEqual(APPROVAL_FRESHNESS.includes(result.status), true);
  assert.equal(result.status, 'CURRENT');
  assert.equal(result.revisionId, 42);
});

test('изменённый базис в памяти делает approval устаревшим', async () => {
  const changed = 'b'.repeat(64);
  const result = await verifyApprovalFreshness(state(), {client: clientWith(changed)});
  assert.equal(result.status, 'STALE');
  assert.equal(result.contextBasisId, changed);
  assert.equal(result.approvedBasisId, basis);
});

test('недоступная память не выдаётся за актуальность', async () => {
  const noClient = await verifyApprovalFreshness(state(), {});
  assert.equal(noClient.status, 'UNVERIFIED');
  assert.deepEqual(noClient.reasons, ['MEMORY_UNAVAILABLE']);

  const failing = {read: async () => { throw Object.assign(new Error('нет связи'), {code: 'CLIENT_UNAVAILABLE'}); }};
  const broken = await verifyApprovalFreshness(state(), {client: failing});
  assert.equal(broken.status, 'UNVERIFIED');
  assert.deepEqual(broken.reasons, ['CLIENT_UNAVAILABLE']);
});

test('без approval или без ссылки на ревизию статус UNVERIFIED', async () => {
  const withoutApproval = state({approval: null});
  assert.equal((await verifyApprovalFreshness(withoutApproval, {client: clientWith(basis)})).status, 'UNVERIFIED');

  const withoutRevision = state({assessmentRevisionId: null});
  const result = await verifyApprovalFreshness(withoutRevision, {client: clientWith(basis)});
  assert.equal(result.status, 'UNVERIFIED');
  assert.deepEqual(result.reasons, ['ASSESSMENT_REVISION_MISSING']);
});
