import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createStateV3, validateStateV3, stateBasisId, runtimeBasisId, nextAction, migrateLegacyState,
  STATE_V3_CONTRACT, LIFECYCLE
} from '../../desktop-qa/state-v3.mjs';

const basis = 'b'.repeat(64);

function approved(overrides = {}) {
  const state = createStateV3({taskId: '28554', contextBasisId: basis});
  state.contextReview.readiness = 'READY';
  state.contextReview.requirementIds = ['R-1', 'R-2'];
  state.contextReview.approval = {status: 'APPROVED', basisId: basis, approvedAt: '2026-11-06T10:00:00Z', approvedBy: 'user'};
  state.lifecycle = 'TEST_BASIS_APPROVED';
  state.productTesting.approvedBasisId = basis;
  state.productTesting.runtimeBasisId = runtimeBasisId({contextBasisId: basis, packageSha256: 'p'.repeat(64), platform: 'macOS', host: 'R7-Presentations'});
  Object.assign(state, overrides);
  return state;
}

function withVerdict(patch = {}) {
  const state = approved();
  state.lifecycle = 'PRODUCT_VERDICT_READY';
  state.productTesting.runtime = {identityVerified: true};
  state.productTesting.cleanup = {status: 'clean', evidence: 'cleanup.json'};
  state.productTesting.results = [{platform: 'macOS', host: 'R7-Presentations', result: 'PASS', evidence: 'run.json'}];
  state.productTesting.verdict = {status: 'PASS', basisId: state.productTesting.runtimeBasisId, at: '2026-11-06T11:00:00Z'};
  Object.assign(state.productTesting, patch.productTesting ?? {});
  Object.assign(state, patch.state ?? {});
  return state;
}

test('свежее v3-состояние валидно на фазе CONTEXT_REVIEW', () => {
  const state = createStateV3({taskId: '28554'});
  const result = validateStateV3(state, {contextBasisId: null});
  assert.equal(result.valid, true, result.problems.join(','));
  assert.equal(result.lifecycle, 'CONTEXT_REVIEW');
  assert.equal(nextAction(state), 'APPROVE_TEST_BASIS');
});

test('context review запрещает runtime, вердикт и публикацию', () => {
  const state = createStateV3({taskId: '28554'});
  state.productTesting.runs = [{runId: 'x'}];
  state.productTesting.verdict = {status: 'PASS'};
  state.publication.receipt = {id: 'r'};
  const result = validateStateV3(state, {contextBasisId: null});
  assert.ok(result.problems.includes('CONTEXT_REVIEW_WITH_RUNS'));
  assert.ok(result.problems.includes('CONTEXT_REVIEW_WITH_VERDICT'));
  assert.ok(result.problems.includes('CONTEXT_REVIEW_WITH_PUBLICATION'));
});

test('тестирование без подтверждённого базиса невозможно', () => {
  const state = approved();
  state.lifecycle = 'PRODUCT_TESTING';
  state.contextReview.approval = {status: 'NONE', basisId: null};
  const result = validateStateV3(state, {contextBasisId: basis});
  assert.ok(result.problems.includes('PRODUCT_TESTING_WITHOUT_APPROVED_BASIS'));
});

test('изменение базиса делает approval stale', () => {
  const state = approved();
  state.lifecycle = 'PRODUCT_TESTING';
  const result = validateStateV3(state, {contextBasisId: 'c'.repeat(64)});
  assert.ok(result.problems.includes('TEST_BASIS_STALE'));
  assert.ok(result.problems.includes('APPROVED_BASIS_MISMATCH'));
});

test('вердикт без результатов не принимается', () => {
  const state = withVerdict({productTesting: {results: []}});
  const result = validateStateV3(state, {contextBasisId: basis});
  assert.ok(result.problems.includes('PRODUCT_VERDICT_WITHOUT_RESULTS'));
});

test('PASS требует чистого cleanup и подтверждённой идентичности', () => {
  const state = withVerdict({productTesting: {cleanup: {status: 'not-run', evidence: null}, runtime: {identityVerified: false}}});
  const result = validateStateV3(state, {contextBasisId: basis});
  assert.ok(result.problems.includes('PASS_WITHOUT_CLEANUP'));
  assert.ok(result.problems.includes('PASS_WITHOUT_IDENTITY'));
});

test('PASS с падающей платформой отклоняется', () => {
  const state = withVerdict({productTesting: {results: [
    {platform: 'macOS', host: 'R7-Presentations', result: 'PASS', evidence: 'a.json'},
    {platform: 'Windows', host: 'PowerPoint', result: 'FAIL', evidence: 'b.json'}
  ]}});
  const result = validateStateV3(state, {contextBasisId: basis});
  assert.ok(result.problems.includes('PASS_WITH_FAILING_PLATFORM'));
});

test('PASS только из NOT_RUN не считается измеренным', () => {
  const state = withVerdict({productTesting: {results: [
    {platform: 'Windows', host: 'Excel', result: 'NOT_RUN'}
  ]}});
  const result = validateStateV3(state, {contextBasisId: basis});
  assert.ok(result.problems.includes('PASS_WITHOUT_MEASURED_PLATFORM'));
});

test('регрессия требует прежний вердикт, новый runtime и причину в scope', () => {
  const state = withVerdict();
  state.lifecycle = 'RELEASE_REGRESSION';
  state.releaseRegression = {previousVerdict: null, runtimeBasisId: state.productTesting.runtimeBasisId, targetScope: ['', {}], contextDelta: null, payloadDelta: null, result: null};
  const result = validateStateV3(state, {contextBasisId: basis});
  assert.ok(result.problems.includes('REGRESSION_WITHOUT_PREVIOUS_VERDICT'));
  assert.ok(result.problems.includes('REGRESSION_RUNTIME_NOT_NEW'));
  assert.ok(result.problems.includes('REGRESSION_SCOPE_WITHOUT_REASON'));
});

test('регрессия не имеет права владеть продуктовым вердиктом', () => {
  const state = withVerdict();
  state.lifecycle = 'RELEASE_REGRESSION';
  state.releaseRegression = {
    previousVerdict: {status: 'PASS', basisId: state.productTesting.runtimeBasisId},
    runtimeBasisId: 'n'.repeat(64), targetScope: ['R-1'], contextDelta: null, payloadDelta: null, result: null,
    verdict: {status: 'PASS'}
  };
  const result = validateStateV3(state, {contextBasisId: basis});
  assert.ok(result.problems.includes('REGRESSION_OWNS_VERDICT'));
});

test('публикация требует user review, approval и read-back', () => {
  const state = withVerdict();
  state.lifecycle = 'PUBLISHED_AND_READ_BACK';
  state.releaseRegression = {
    previousVerdict: {status: 'PASS', basisId: state.productTesting.runtimeBasisId},
    runtimeBasisId: 'n'.repeat(64), targetScope: ['R-1'], contextDelta: null, payloadDelta: null,
    result: {status: 'PASS', evidence: 'regression.json'}
  };
  state.publication = {userReviewed: false, approval: {status: 'NONE', basisId: null}, receipt: null, readBack: null};
  const result = validateStateV3(state, {contextBasisId: basis});
  assert.ok(result.problems.includes('PUBLICATION_WITHOUT_USER_REVIEW'));
  assert.ok(result.problems.includes('PUBLICATION_WITHOUT_APPROVAL'));
  assert.ok(result.problems.includes('PUBLICATION_WITHOUT_RECEIPT'));
  assert.ok(result.problems.includes('PUBLICATION_WITHOUT_READ_BACK'));
});

test('полный трёхфазный цикл валиден', () => {
  const state = withVerdict();
  state.lifecycle = 'PUBLISHED_AND_READ_BACK';
  state.releaseRegression = {
    previousVerdict: {status: 'PASS', basisId: state.productTesting.runtimeBasisId},
    runtimeBasisId: 'n'.repeat(64), targetScope: [{requirementId: 'R-1', reason: 'исправлен дефект 28554'}],
    contextDelta: {changedSourceIds: []}, payloadDelta: {packageSha256: 'q'.repeat(64)},
    result: {status: 'PASS', evidence: 'regression.json'}
  };
  state.publication = {
    userReviewed: true,
    approval: {status: 'APPROVED', basisId: basis, approvedAt: '2026-11-06T12:00:00Z'},
    receipt: {id: 'bitrix-comment-1'}, readBack: {verified: true}
  };
  const result = validateStateV3(state, {contextBasisId: basis});
  assert.equal(result.valid, true, result.problems.join(','));
  assert.equal(nextAction(state), 'DONE');
});

test('runtimeBasisId зависит от payload, платформы и revision тестов', () => {
  const base = {contextBasisId: basis, packageSha256: 'p'.repeat(64), platform: 'macOS', host: 'R7-Presentations', testsRevision: 'abc'};
  const id = runtimeBasisId(base);
  assert.notEqual(runtimeBasisId({...base, packageSha256: 'z'.repeat(64)}), id);
  assert.notEqual(runtimeBasisId({...base, host: 'PowerPoint'}), id);
  assert.notEqual(runtimeBasisId({...base, testsRevision: 'def'}), id);
  assert.notEqual(runtimeBasisId({...base, loadedFiles: [{path: 'a.dll', sha256: '1'}]}), id);
  assert.equal(runtimeBasisId(base), id);
});

test('stateBasisId меняется вместе с набором требований', () => {
  const state = approved();
  const first = stateBasisId(state);
  state.contextReview.requirementIds = ['R-1'];
  assert.notEqual(stateBasisId(state), first);
});

test('legacy retest мигрирует в черновик с обязательным review', () => {
  const draft = migrateLegacyState({schema_version: 2, task_id: '28554', mode: 'retest'});
  assert.equal(draft.contract, STATE_V3_CONTRACT);
  assert.equal(draft.lifecycle, 'CONTEXT_REVIEW');
  assert.equal(draft.migration.code, 'MIGRATION_REVIEW_REQUIRED');
  assert.equal(draft.migration.reviewRequired, true);
  assert.equal(draft.migration.legacyAlias, 'RELEASE_REGRESSION');
  assert.ok(LIFECYCLE.includes(draft.lifecycle));
});

test('неизвестный lifecycle отклоняется', () => {
  const state = createStateV3({taskId: '1'});
  state.lifecycle = 'TESTING';
  const result = validateStateV3(state, {contextBasisId: null});
  assert.ok(result.problems.includes('LIFECYCLE_UNKNOWN'));
});
