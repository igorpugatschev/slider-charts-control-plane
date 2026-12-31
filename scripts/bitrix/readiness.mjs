import {validateAssessment, ASSESSMENT_CONTRACT} from './assessment.mjs';

export const READINESS_CONTRACT = 'bitrix-source-readiness-v1';
export const READINESS_STATES = ['NOT_ASSESSED', 'IN_REVIEW', 'INCOMPLETE', 'CONFLICT', 'READY'];

// Readiness — детерминированная функция от сохранённых решений. Никакого чтения текста
// требований здесь нет: если решение не записано человеком/агентом, оно отсутствует.
export function computeReadiness({manifest, assessment = null} = {}) {
  const reasons = [];
  if (!manifest || typeof manifest !== 'object') {
    return {contract: READINESS_CONTRACT, state: 'INCOMPLETE', reasons: [{code: 'MANIFEST_MISSING', detail: null}], contextBasisId: null, denominator: null};
  }
  if (manifest.schemaVersion !== 2) {
    return {
      contract: READINESS_CONTRACT,
      state: 'NOT_ASSESSED',
      reasons: [{code: 'MANIFEST_V1_NO_READINESS', detail: 'манифест v1 не получает semantic readiness'}],
      contextBasisId: null,
      denominator: null
    };
  }
  const requiredSources = manifest.sources.filter(source => source.required);
  const denominator = {required: requiredSources.length, total: manifest.sources.length};

  if (!assessment) {
    return {contract: READINESS_CONTRACT, state: 'NOT_ASSESSED', reasons: [{code: 'ASSESSMENT_MISSING', detail: null}], contextBasisId: null, denominator};
  }
  if (assessment.contract !== ASSESSMENT_CONTRACT) {
    return {contract: READINESS_CONTRACT, state: 'INCOMPLETE', reasons: [{code: 'ASSESSMENT_CONTRACT_UNSUPPORTED', detail: String(assessment.contract)}], contextBasisId: null, denominator};
  }

  const validation = validateAssessment(assessment, {manifest});
  if (!validation.valid) {
    const hard = validation.problems.some(problem => problem.code === 'CONTEXT_BASIS_MISMATCH' || problem.code.startsWith('REQUIREMENT') || problem.code.startsWith('SOURCE'));
    return {
      contract: READINESS_CONTRACT,
      state: hard ? 'INCOMPLETE' : 'IN_REVIEW',
      reasons: validation.problems,
      contextBasisId: validation.contextBasisId,
      denominator
    };
  }

  const reviews = new Map(assessment.sourceReviews.map(review => [review.sourceId, review]));
  const excluded = new Map((assessment.scopeDecisions ?? []).filter(decision => decision.decision === 'EXCLUDED').map(decision => [decision.sourceId, decision]));

  for (const source of requiredSources) {
    const review = reviews.get(source.sourceId);
    if (!review) {
      reasons.push({code: 'REQUIRED_SOURCE_UNREVIEWED', detail: source.sourceId});
      continue;
    }
    if (review.state === 'EXCLUDED') {
      const decision = excluded.get(source.sourceId);
      if (!decision?.reason) reasons.push({code: 'REQUIRED_SOURCE_EXCLUDED_WITHOUT_REASON', detail: source.sourceId});
      continue;
    }
    if (review.state !== 'READ') {
      reasons.push({code: `REQUIRED_SOURCE_${review.state}`, detail: source.sourceId});
    }
    // Сверка с текущим содержимым манифеста: устаревший review не считается чтением.
    if (source.contentSha256 !== null && review.contentSha256 !== source.contentSha256) {
      reasons.push({code: 'SOURCE_REVIEW_STALE', detail: source.sourceId});
    }
    if (source.metadataSha256 !== review.metadataSha256) {
      reasons.push({code: 'SOURCE_REVIEW_METADATA_STALE', detail: source.sourceId});
    }
  }

  const confirmedRequirements = new Set();
  for (const requirement of assessment.requirements ?? []) {
    if (requirement.state === 'EXCLUDED') continue;
    if (requirement.state !== 'CONFIRMED') {
      reasons.push({code: 'REQUIREMENT_NOT_CONFIRMED', detail: requirement.requirementId});
      continue;
    }
    confirmedRequirements.add(requirement.requirementId);
  }
  if (confirmedRequirements.size === 0) reasons.push({code: 'NO_CONFIRMED_REQUIREMENTS', detail: null});

  const oracleByRequirement = new Map();
  for (const decision of assessment.oracleDecisions ?? []) {
    oracleByRequirement.set(decision.requirementId, decision);
    if (decision.decision === 'CONFLICT') reasons.push({code: 'ORACLE_CONFLICT', detail: decision.requirementId});
    else if (decision.decision === 'UNKNOWN') reasons.push({code: 'ORACLE_UNKNOWN', detail: decision.requirementId});
    else if (decision.decision === 'ORACLE_REQUIRED') reasons.push({code: 'ORACLE_REQUIRED', detail: decision.requirementId});
  }
  for (const requirementId of confirmedRequirements) {
    const decision = oracleByRequirement.get(requirementId);
    if (!decision) reasons.push({code: 'ORACLE_DECISION_MISSING', detail: requirementId});
    else if (decision.decision === 'EXCLUDED') reasons.push({code: 'ORACLE_EXCLUDED_FOR_CONFIRMED_REQUIREMENT', detail: requirementId});
    else if (decision.decision !== 'CONFIRMED') reasons.push({code: 'ORACLE_NOT_CONFIRMED', detail: requirementId});
  }

  const conflict = reasons.some(reason => reason.code === 'ORACLE_CONFLICT');
  const state = reasons.length === 0 ? 'READY' : conflict ? 'CONFLICT' : reasons.some(reason => /UNREVIEWED|NOT_CONFIRMED|MISSING|STALE|BLOCKED|PARTIAL/.test(reason.code)) ? 'INCOMPLETE' : 'IN_REVIEW';
  return {contract: READINESS_CONTRACT, state, reasons, contextBasisId: validation.contextBasisId, denominator};
}
