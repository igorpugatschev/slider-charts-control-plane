import {createHash} from 'node:crypto';

export const ASSESSMENT_CONTRACT = 'bitrix-source-assessment-v1';

export const SOURCE_REVIEW_STATES = ['UNREVIEWED', 'READ', 'PARTIAL', 'BLOCKED', 'STALE', 'EXCLUDED'];
export const ORACLE_DECISIONS = ['CONFIRMED', 'EXCLUDED', 'UNKNOWN', 'CONFLICT', 'ORACLE_REQUIRED'];
export const SCOPE_DECISIONS = ['REQUIRED', 'OPTIONAL', 'EXCLUDED'];
export const REQUIREMENT_STATES = ['DRAFT', 'CONFIRMED', 'EXCLUDED'];

export class AssessmentError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'AssessmentError';
    this.code = code;
  }
}

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

export function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function requireString(value, field) {
  if (typeof value !== 'string' || !value.trim()) throw new AssessmentError('INVALID_ASSESSMENT', `${field} обязателен`);
  return value;
}

// contextBasisId намеренно не включает timestamps, локальные пути, runtime package SHA и telemetry:
// изменение любого из них не должно требовать повторного чтения источников.
export function contextBasisId(assessment) {
  const payload = {
    taskId: assessment.taskId,
    sources: (assessment.sourceReviews ?? [])
      .map(review => ({
        sourceId: review.sourceId,
        metadataSha256: review.metadataSha256 ?? null,
        contentSha256: review.contentSha256 ?? null,
        review: review.state
      }))
      .sort((left, right) => left.sourceId.localeCompare(right.sourceId)),
    requirements: (assessment.requirements ?? []).map(requirement => ({
      requirementId: requirement.requirementId,
      text: requirement.text,
      sourceIds: [...(requirement.sourceIds ?? [])].sort(),
      state: requirement.state
    })),
    oracleDecisions: (assessment.oracleDecisions ?? []).map(decision => ({
      requirementId: decision.requirementId,
      decision: decision.decision,
      statement: decision.statement ?? null
    })),
    scopeDecisions: (assessment.scopeDecisions ?? []).map(decision => ({
      sourceId: decision.sourceId,
      decision: decision.decision,
      reason: decision.reason ?? null
    }))
  };
  return sha256(canonical(payload));
}

export function createAssessment({taskId, manifestSources = [], sourceReviews = [], requirements = [], oracleDecisions = [], scopeDecisions = [], gaps = []} = {}) {
  const assessment = {
    contract: ASSESSMENT_CONTRACT,
    taskId: requireString(taskId, 'taskId'),
    manifestSourceIds: manifestSources.map(source => source.sourceId),
    sourceReviews,
    requirements,
    oracleDecisions,
    scopeDecisions,
    gaps,
    contextBasisId: null
  };
  assessment.contextBasisId = contextBasisId(assessment);
  return assessment;
}

// Валидатор проверяет только сохранённые решения: он не интерпретирует текст требований.
export function validateAssessment(assessment, {manifest = null} = {}) {
  const problems = [];
  if (!assessment || typeof assessment !== 'object') throw new AssessmentError('INVALID_ASSESSMENT', 'assessment обязателен');
  if (assessment.contract !== ASSESSMENT_CONTRACT) problems.push({code: 'ASSESSMENT_CONTRACT_UNSUPPORTED', detail: String(assessment.contract)});
  if (typeof assessment.taskId !== 'string' || !assessment.taskId) problems.push({code: 'TASK_ID_MISSING', detail: null});

  const knownSources = new Set(manifest ? manifest.sources.map(source => source.sourceId) : assessment.manifestSourceIds ?? []);
  const reviewed = new Map();
  for (const review of assessment.sourceReviews ?? []) {
    if (!knownSources.has(review.sourceId)) problems.push({code: 'SOURCE_NOT_IN_MANIFEST', detail: review.sourceId});
    if (!SOURCE_REVIEW_STATES.includes(review.state)) problems.push({code: 'SOURCE_REVIEW_STATE_UNKNOWN', detail: review.state});
    if (reviewed.has(review.sourceId)) problems.push({code: 'SOURCE_REVIEW_DUPLICATED', detail: review.sourceId});
    reviewed.set(review.sourceId, review);
  }

  const requirementIds = new Set();
  for (const requirement of assessment.requirements ?? []) {
    if (!requirement.requirementId) problems.push({code: 'REQUIREMENT_ID_MISSING', detail: null});
    if (requirementIds.has(requirement.requirementId)) problems.push({code: 'REQUIREMENT_DUPLICATED', detail: requirement.requirementId});
    requirementIds.add(requirement.requirementId);
    if (!REQUIREMENT_STATES.includes(requirement.state)) problems.push({code: 'REQUIREMENT_STATE_UNKNOWN', detail: requirement.state});
    if (!Array.isArray(requirement.sourceIds) || requirement.sourceIds.length === 0) {
      problems.push({code: 'REQUIREMENT_WITHOUT_PROVENANCE', detail: requirement.requirementId});
    } else {
      for (const sourceId of requirement.sourceIds) {
        if (!knownSources.has(sourceId)) problems.push({code: 'REQUIREMENT_SOURCE_UNKNOWN', detail: `${requirement.requirementId}:${sourceId}`});
        const review = reviewed.get(sourceId);
        if (requirement.state === 'CONFIRMED' && review && review.state !== 'READ') {
          problems.push({code: 'REQUIREMENT_SOURCE_NOT_READ', detail: `${requirement.requirementId}:${sourceId}`});
        }
      }
    }
  }

  for (const decision of assessment.oracleDecisions ?? []) {
    if (!ORACLE_DECISIONS.includes(decision.decision)) problems.push({code: 'ORACLE_DECISION_UNKNOWN', detail: decision.decision});
    if (!requirementIds.has(decision.requirementId)) problems.push({code: 'ORACLE_DECISION_REQUIREMENT_UNKNOWN', detail: decision.requirementId});
  }

  for (const decision of assessment.scopeDecisions ?? []) {
    if (!SCOPE_DECISIONS.includes(decision.decision)) problems.push({code: 'SCOPE_DECISION_UNKNOWN', detail: decision.decision});
    if (!knownSources.has(decision.sourceId)) problems.push({code: 'SCOPE_DECISION_SOURCE_UNKNOWN', detail: decision.sourceId});
    if (decision.decision === 'EXCLUDED' && !decision.reason) problems.push({code: 'SCOPE_EXCLUSION_WITHOUT_REASON', detail: decision.sourceId});
  }

  const expectedBasis = contextBasisId(assessment);
  if (assessment.contextBasisId !== expectedBasis) {
    problems.push({code: 'CONTEXT_BASIS_MISMATCH', detail: `${assessment.contextBasisId} != ${expectedBasis}`});
  }
  return {valid: problems.length === 0, contextBasisId: expectedBasis, problems};
}
