import { fail } from './safety.mjs';

const string = value => typeof value === 'string' && /^[a-zA-Z0-9_@./+ :()\-<>=*|^~]{1,240}$/.test(value);
const id = value => typeof value === 'string' && /^(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]{1,100}$/i.test(value);
const version = value => typeof value === 'string' && /^v?\d+\.\d+(?:\.\d+)?[a-zA-Z0-9.+_-]*$/.test(value);
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const sha = value => typeof value === 'string' && /^[a-f0-9]{40,64}$/.test(value);
const boolean = value => typeof value === 'boolean';
const enumOf = (...values) => value => values.includes(value);
const nullable = validator => value => value === null || validator(value);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
function shape(value, validators) {
  return object(value) && Object.keys(value).length === Object.keys(validators).length &&
    Object.entries(validators).every(([key, validator]) => Object.hasOwn(value, key) && validator(value[key]));
}
const list = validator => value => Array.isArray(value) && value.length <= 4000 && value.every(validator);
const uniqueList = (validator, key) => value => list(validator)(value) && new Set(value.map(key)).size === value.length;
const inventory = uniqueList(item => shape(item, { id, sha256: nullable(hash), inherited: boolean }), item => item.id);
const engines = value => object(value) && Object.keys(value).every(key => ['node', 'npm'].includes(key)) && Object.values(value).every(string);
const dependency = value => shape(value, {
  lockSha256: hash, manifestSha256: hash, installedSha256: hash,
  packages: n => Number.isSafeInteger(n) && n >= 0, engines: nullable(engines), nvmrc: nullable(version),
});
const repo = value => shape(value, { sha, dirty: boolean });
const phases = ['pre-task', 'pre-edit', 'pre-commit', 'post-task'];
const reasons = enumOf('NOT_FOUND', 'READ_FAILED', 'UNSAFE_PATH', 'UNSAFE_INPUT', 'INPUT_TOO_LARGE',
  'INPUT_CHANGED', 'JSON_INVALID', 'PROBE_INVALID', 'PROBE_UNAVAILABLE', 'VERSION_AMBIGUOUS',
  'RECEIPT_MISSING', 'LOCK_INVALID', 'PIN_INVALID', 'CONFIG_INVALID', 'DISK_TYPE_UNKNOWN',
  'COVERAGE_INCOMPLETE', 'CONNECTION_NOT_PROBED', 'RECEIPT_NOT_REVALIDATED', 'RESOLVER_UNAVAILABLE');
export const fields = {
  'runtime.node': version, 'runtime.npm': version, 'runtime.git': version,
  'runtime.platform': enumOf('win32', 'darwin', 'linux', 'freebsd', 'openbsd', 'aix', 'sunos', 'android'),
  'runtime.arch': enumOf('x64', 'arm64', 'ia32', 'arm', 'ppc64', 's390x', 'riscv64', 'loong64'),
  'runtime.osRelease': string, 'repos.controlPlane': repo, 'repos.chartsAutotests': repo,
  'dependencies.framework': dependency, 'dependencies.bitrix': dependency, 'dependencies.playwright': dependency,
  'graphify.pin': value => shape(value, { version, requirementsSha256: hash }),
  'graphify.installed': version,
  'graphify.receipt': value => shape(value, { schemaVersion: n => Number.isSafeInteger(n) && n > 0,
    freshness: enumOf('CURRENT', 'STALE', 'UNKNOWN'), extraction: enumOf('PARTIAL', 'COMPLETE', 'UNKNOWN'), sourceSha: sha }),
  'clients.versions': uniqueList(item => shape(item, { id: enumOf('opencode', 'codex'), version }), item => item.id),
  'clients.mcpDeclarations': uniqueList(item => shape(item, { id, enabled: nullable(boolean), type: enumOf('local', 'remote', 'stdio', 'sse', 'http', 'unknown') }), item => item.id),
  'clients.mcpConnections': value => Array.isArray(value) && value.length === 0,
  'skills.project': inventory, 'skills.global': inventory, 'plugins.global': inventory,
  'hooks.phases': value => shape(value, { sha256: hash, phases: value => list(enumOf(...phases))(value) && new Set(value).size === value.length }),
  'disks.state': enumOf('LOCAL', 'NETWORK'), 'disks.reports': enumOf('LOCAL', 'NETWORK'),
};
const platform = new Set(['runtime.platform', 'runtime.arch', 'runtime.osRelease']);
export const policy = id => platform.has(id) ? 'PLATFORM' : 'EXACT';
export const observation = (id, value, source, kind = 'FILE', status = 'OBSERVED', reason = null) => ({
  status, reason, origin: { kind, source }, policy: policy(id), value,
});
export function validateSnapshot(snapshot) {
  if (!shape(snapshot, {
    contract: enumOf('environment-snapshot-v1'), schemaVersion: enumOf(1),
    capturedAt: value => typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) && Number.isFinite(Date.parse(value)),
    hostId: value => typeof value === 'string' && /^[a-f0-9]{16}$/.test(value), observations: object,
  })) fail('SCHEMA_INVALID');
  if (Object.keys(snapshot.observations).length !== Object.keys(fields).length) fail('SCHEMA_INVALID');
  for (const [id, validator] of Object.entries(fields)) {
    const item = snapshot.observations[id];
    if (!shape(item, {
      status: enumOf('OBSERVED', 'DECLARED', 'UNKNOWN', 'DEGRADED'),
      reason: nullable(reasons),
      origin: value => shape(value, { kind: enumOf('FILE', 'PROCESS', 'FILESYSTEM', 'DECLARATION', 'POLICY'),
        source: value => typeof value === 'string' && /^(?:\$(?:REPO|HOME|FRAMEWORK)|process|os)(?:\/[a-zA-Z0-9_.@/ -]+)?$/.test(value) && !value.includes('..') }),
      policy: enumOf(policy(id)), value: nullable(validator),
    })) fail('SCHEMA_INVALID');
    const known = ['OBSERVED', 'DECLARED'].includes(item.status);
    if (known && (item.value === null || item.reason !== null) || !known && item.reason === null) fail('SCHEMA_INVALID');
    if (known && ['skills.project', 'skills.global', 'plugins.global'].includes(id) && item.value.some(entry => entry.sha256 === null)) fail('SCHEMA_INVALID');
    if (known && id === 'clients.mcpDeclarations' && item.value.some(entry => entry.enabled === null)) fail('SCHEMA_INVALID');
    if (known && id === 'graphify.receipt' && [item.value.freshness, item.value.extraction].includes('UNKNOWN')) fail('SCHEMA_INVALID');
  }
  return snapshot;
}
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).sort().join(',')}]`;
  if (object(value)) return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}
export function compareSnapshots(a, b) {
  validateSnapshot(a); validateSnapshot(b);
  const result = { contract: 'environment-comparison-v1', status: 'COMPARABLE', platformVerdict: 'NOT_ASSESSED',
    drift: [], expectedDifferences: [], incomplete: [], matching: [] };
  for (const id of Object.keys(fields)) {
    const left = a.observations[id], right = b.observations[id];
    const known = item => ['OBSERVED', 'DECLARED'].includes(item.status);
    if (!known(left) || !known(right)) result.incomplete.push({ id, left: left.status, right: right.status, reasons: [left.reason, right.reason] });
    // Даже частично доступный inventory не должен скрывать наблюдаемое изменение.
    if (canonical(left.value) !== canonical(right.value) || known(left) && known(right) && left.status !== right.status) {
      const target = policy(id) === 'PLATFORM' ? result.expectedDifferences : result.drift;
      target.push({ id, code: policy(id) === 'PLATFORM' ? 'EXPECTED_PLATFORM_DIFFERENCE' : 'OBSERVATION_CHANGED' });
    } else if (known(left) && known(right)) result.matching.push(id);
  }
  result.status = result.drift.length ? 'DRIFT' : result.incomplete.length ? 'INCOMPLETE' : 'COMPARABLE';
  return result;
}
