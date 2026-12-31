import {createHash} from 'node:crypto';

export const STATE_V3_SCHEMA = 3;
export const STATE_V3_CONTRACT = 'slider-diagram-task-state-v3';

export const LIFECYCLE = [
  'CONTEXT_REVIEW',
  'TEST_BASIS_APPROVED',
  'PRODUCT_TESTING',
  'PRODUCT_VERDICT_READY',
  'RELEASE_REGRESSION',
  'REGRESSION_RESULT_READY',
  'USER_REVIEW',
  'PUBLICATION_APPROVED',
  'PUBLISHED_AND_READ_BACK'
];

export const PLATFORM_RESULTS = ['PASS', 'FAIL', 'BLOCKED', 'SCOPED', 'NOT_RUN'];
export const VERDICT_STATES = ['PASS', 'FAIL', 'BLOCKED', 'SCOPED'];

const sha256 = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

// Идентификатор базиса задачи: только ссылки на решения, без копий требований.
export function stateBasisId(state) {
  return sha256({
    taskId: state.taskId ?? null,
    contextBasisId: state.contextReview?.contextBasisId ?? null,
    requirements: (state.contextReview?.requirementIds ?? []).slice().sort()
  });
}

// Runtime-базис описывает именно проверявшийся payload, а не намерение его проверить.
export function runtimeBasisId(input) {
  return sha256({
    contextBasisId: input.contextBasisId ?? null,
    packageSha256: input.packageSha256 ?? null,
    loadedFiles: (input.loadedFiles ?? [])
      .map(file => `${file.path}:${file.sha256}`)
      .sort(),
    platform: input.platform ?? null,
    host: input.host ?? null,
    productVersion: input.productVersion ?? null,
    adapterRevision: input.adapterRevision ?? null,
    testsRevision: input.testsRevision ?? null,
    sourceRelation: input.sourceRelation ?? null
  });
}

export function createStateV3({taskId, contextBasisId = null, storeId = null, scopeId = null, snapshotId = null} = {}) {
  return {
    schemaVersion: STATE_V3_SCHEMA,
    contract: STATE_V3_CONTRACT,
    taskId: taskId ?? null,
    lifecycle: 'CONTEXT_REVIEW',
    contextReview: {
      storeId,
      scopeId,
      snapshotId,
      contextBasisId,
      readiness: 'NOT_ASSESSED',
      requirementIds: [],
      approval: {status: 'NONE', basisId: null, approvedAt: null, approvedBy: null}
    },
    productTesting: {
      approvedBasisId: null,
      runtimeBasisId: null,
      runtime: null,
      runs: [],
      results: [],
      cleanup: {status: 'not-run', evidence: null},
      verdict: null
    },
    releaseRegression: {
      previousVerdict: null,
      runtimeBasisId: null,
      targetScope: [],
      contextDelta: null,
      payloadDelta: null,
      result: null
    },
    publication: {
      userReviewed: false,
      approval: {status: 'NONE', basisId: null, approvedAt: null},
      receipt: null,
      readBack: null
    }
  };
}

function push(problems, condition, code) {
  if (!condition) problems.push(code);
}

export const APPROVAL_FRESHNESS = Object.freeze(['CURRENT', 'STALE', 'UNVERIFIED']);

// Сверка approval с фактическим содержимым памяти. Недоступность памяти не превращается
// в «актуально»: возвращается UNVERIFIED, и это решение фиксируется явно.
export async function verifyApprovalFreshness(state, {client} = {}) {
  const review = state?.contextReview ?? {};
  const approval = review.approval;
  const approvedBasisId = approval?.basisId ?? review.contextBasisId ?? null;
  if (!approval || approval.status !== 'APPROVED') return {status: 'UNVERIFIED', reasons: ['APPROVAL_MISSING']};
  if (!client) return {status: 'UNVERIFIED', reasons: ['MEMORY_UNAVAILABLE']};
  if (!review.assessmentRevisionId) return {status: 'UNVERIFIED', reasons: ['ASSESSMENT_REVISION_MISSING']};
  try {
    const stored = await client.read({itemId: `assessment:${state.taskId}`, revisionId: review.assessmentRevisionId});
    const currentBasisId = JSON.parse(stored.text).contextBasisId;
    if (currentBasisId === approvedBasisId) {
      return {status: 'CURRENT', contextBasisId: currentBasisId, revisionId: review.assessmentRevisionId};
    }
    return {status: 'STALE', contextBasisId: currentBasisId, approvedBasisId, revisionId: review.assessmentRevisionId};
  } catch (error) {
    return {status: 'UNVERIFIED', reasons: [error?.code ?? 'MEMORY_UNAVAILABLE']};
  }
}

export function validateStateV3(state, {contextBasisId = state?.contextReview?.contextBasisId ?? null} = {}) {
  const problems = [];
  push(problems, state && typeof state === 'object', 'STATE_NOT_OBJECT');
  if (!state || typeof state !== 'object') return {valid: false, lifecycle: null, problems};
  push(problems, state.schemaVersion === STATE_V3_SCHEMA, 'SCHEMA_VERSION_UNSUPPORTED');
  push(problems, state.contract === STATE_V3_CONTRACT, 'CONTRACT_UNSUPPORTED');
  push(problems, typeof state.taskId === 'string' && state.taskId.length > 0, 'TASK_ID_MISSING');
  push(problems, LIFECYCLE.includes(state.lifecycle), 'LIFECYCLE_UNKNOWN');
  for (const section of ['contextReview', 'productTesting', 'releaseRegression', 'publication']) {
    push(problems, state[section] && typeof state[section] === 'object', `SECTION_MISSING_${section.toUpperCase()}`);
  }
  if (problems.length) return {valid: false, lifecycle: state.lifecycle ?? null, problems};

  const approval = state.contextReview.approval ?? {};
  const approvalMatchesBasis = approval.status === 'APPROVED' && approval.basisId === contextBasisId && contextBasisId !== null;
  const approvalStale = approval.status === 'APPROVED' && approval.basisId !== contextBasisId;
  if (approvalStale) problems.push('TEST_BASIS_STALE');

  const phase = state.lifecycle;

  // До подтверждения базиса не может быть ни runtime, ни вердикта, ни публикации.
  if (phase === 'CONTEXT_REVIEW') {
    push(problems, state.productTesting.runs.length === 0, 'CONTEXT_REVIEW_WITH_RUNS');
    push(problems, state.productTesting.verdict === null, 'CONTEXT_REVIEW_WITH_VERDICT');
    push(problems, state.publication.receipt === null && state.publication.approval.status === 'NONE', 'CONTEXT_REVIEW_WITH_PUBLICATION');
  }

  const testingStarted = ['PRODUCT_TESTING', 'PRODUCT_VERDICT_READY', 'RELEASE_REGRESSION', 'REGRESSION_RESULT_READY', 'USER_REVIEW', 'PUBLICATION_APPROVED', 'PUBLISHED_AND_READ_BACK'].includes(phase);
  if (testingStarted) {
    push(problems, approvalMatchesBasis, 'PRODUCT_TESTING_WITHOUT_APPROVED_BASIS');
    push(problems, typeof state.productTesting.approvedBasisId === 'string' && state.productTesting.approvedBasisId === contextBasisId, 'APPROVED_BASIS_MISMATCH');
    push(problems, typeof state.productTesting.runtimeBasisId === 'string' && state.productTesting.runtimeBasisId.length > 0, 'RUNTIME_BASIS_MISSING');
  }

  if (['PRODUCT_VERDICT_READY', 'RELEASE_REGRESSION', 'REGRESSION_RESULT_READY', 'USER_REVIEW', 'PUBLICATION_APPROVED', 'PUBLISHED_AND_READ_BACK'].includes(phase)) {
    const verdict = state.productTesting.verdict;
    push(problems, verdict && VERDICT_STATES.includes(verdict.status), 'PRODUCT_VERDICT_MISSING');
    if (verdict) {
      push(problems, verdict.basisId === state.productTesting.runtimeBasisId, 'PRODUCT_VERDICT_RUNTIME_MISMATCH');
      push(problems, Array.isArray(state.productTesting.results) && state.productTesting.results.length > 0, 'PRODUCT_VERDICT_WITHOUT_RESULTS');
      for (const row of state.productTesting.results ?? []) {
        push(problems, PLATFORM_RESULTS.includes(row.result), 'PLATFORM_RESULT_UNKNOWN');
        push(problems, Boolean(row.platform) && Boolean(row.host), 'PLATFORM_RESULT_IDENTITY_MISSING');
        push(problems, row.result === 'NOT_RUN' || Boolean(row.evidence), 'PLATFORM_RESULT_WITHOUT_EVIDENCE');
      }
      if (verdict.status === 'PASS') {
        push(problems, state.productTesting.cleanup?.status === 'clean', 'PASS_WITHOUT_CLEANUP');
        push(problems, state.productTesting.runtime?.identityVerified === true, 'PASS_WITHOUT_IDENTITY');
        push(problems, (state.productTesting.results ?? []).every(row => row.result === 'PASS' || row.result === 'SCOPED' || row.result === 'NOT_RUN'), 'PASS_WITH_FAILING_PLATFORM');
        push(problems, (state.productTesting.results ?? []).some(row => row.result !== 'NOT_RUN'), 'PASS_WITHOUT_MEASURED_PLATFORM');
        push(problems, verdict.status !== 'SCOPED' || (state.productTesting.results ?? []).some(row => row.result === 'SCOPED'), 'SCOPED_WITHOUT_SCOPE');
      }
    }
  }

  const regressionStarted = ['RELEASE_REGRESSION', 'REGRESSION_RESULT_READY', 'USER_REVIEW', 'PUBLICATION_APPROVED', 'PUBLISHED_AND_READ_BACK'].includes(phase);
  if (regressionStarted) {
    push(problems, Boolean(state.releaseRegression.previousVerdict), 'REGRESSION_WITHOUT_PREVIOUS_VERDICT');
    push(problems, typeof state.releaseRegression.runtimeBasisId === 'string' && state.releaseRegression.runtimeBasisId !== state.productTesting.runtimeBasisId, 'REGRESSION_RUNTIME_NOT_NEW');
    push(problems, Array.isArray(state.releaseRegression.targetScope) && state.releaseRegression.targetScope.length > 0, 'REGRESSION_SCOPE_EMPTY');
    for (const entry of state.releaseRegression.targetScope ?? []) {
      push(problems, typeof entry === 'string' ? entry.length > 0 : Boolean(entry?.reason), 'REGRESSION_SCOPE_WITHOUT_REASON');
    }
    // Регрессия не перезаписывает продуктовый вердикт: он остаётся в productTesting.
    push(problems, !Object.prototype.hasOwnProperty.call(state.releaseRegression, 'verdict'), 'REGRESSION_OWNS_VERDICT');
  }

  if (['REGRESSION_RESULT_READY', 'USER_REVIEW', 'PUBLICATION_APPROVED', 'PUBLISHED_AND_READ_BACK'].includes(phase)) {
    const result = state.releaseRegression.result;
    push(problems, result && PLATFORM_RESULTS.includes(result.status), 'REGRESSION_RESULT_MISSING');
  }

  if (phase === 'USER_REVIEW') {
    push(problems, state.publication.userReviewed === false, 'USER_REVIEW_ALREADY_MARKED');
  }

  if (['PUBLICATION_APPROVED', 'PUBLISHED_AND_READ_BACK'].includes(phase)) {
    push(problems, state.publication.userReviewed === true, 'PUBLICATION_WITHOUT_USER_REVIEW');
    push(problems, state.publication.approval?.status === 'APPROVED', 'PUBLICATION_WITHOUT_APPROVAL');
    push(problems, state.publication.approval?.basisId === contextBasisId, 'PUBLICATION_APPROVAL_BASIS_MISMATCH');
  }

  if (phase === 'PUBLISHED_AND_READ_BACK') {
    push(problems, Boolean(state.publication.receipt), 'PUBLICATION_WITHOUT_RECEIPT');
    push(problems, Boolean(state.publication.readBack), 'PUBLICATION_WITHOUT_READ_BACK');
  }

  return {valid: problems.length === 0, lifecycle: phase, problems};
}

export const NEXT_ACTION = {
  CONTEXT_REVIEW: 'APPROVE_TEST_BASIS',
  TEST_BASIS_APPROVED: 'RUN_PRODUCT_TESTING',
  PRODUCT_TESTING: 'RECORD_PRODUCT_VERDICT',
  PRODUCT_VERDICT_READY: 'RUN_RELEASE_REGRESSION',
  RELEASE_REGRESSION: 'RECORD_REGRESSION_RESULT',
  REGRESSION_RESULT_READY: 'REQUEST_USER_REVIEW',
  USER_REVIEW: 'APPROVE_PUBLICATION',
  PUBLICATION_APPROVED: 'PUBLISH_AND_READ_BACK',
  PUBLISHED_AND_READ_BACK: 'DONE'
};

export function nextAction(state) {
  return NEXT_ACTION[state?.lifecycle] ?? 'UNKNOWN_LIFECYCLE';
}

// v1/v2 не переписываются: миграция даёт черновик, который требует явного review.
export function migrateLegacyState(legacy) {
  const mode = legacy?.mode ?? null;
  const draft = createStateV3({taskId: legacy?.task_id ?? null});
  draft.lifecycle = 'CONTEXT_REVIEW';
  draft.migration = {
    reviewRequired: true,
    code: 'MIGRATION_REVIEW_REQUIRED',
    fromSchema: legacy?.schema_version ?? null,
    fromMode: mode,
    legacyAlias: mode === 'retest' ? 'RELEASE_REGRESSION' : null,
    note: 'перенос требует проверки человеком: legacy-состояние не содержит трёхфазных секций'
  };
  return draft;
}
