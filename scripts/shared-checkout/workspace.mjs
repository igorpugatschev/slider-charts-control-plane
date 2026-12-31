import crypto from 'node:crypto';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const CONTRACT = 'shared-checkout-v1';
export const SCHEMA_VERSION = 1;
export const ABSENT_REVISION = 'ABSENT';
export const DEFAULT_MAX_BYTES = 1024 * 1024;
export const DEFAULT_WAIT_MS = 250;
export const DEFAULT_RECOVERY_GRACE_MS = 30_000;

const ACTIVE_STATUSES = new Set(['ACTIVE', 'WAITING']);
const TASK_STATUSES = new Set(['ACTIVE', 'WAITING', 'DONE', 'FAILED', 'ABANDONED']);
const ID_PATTERN = /^[A-Za-z0-9._-]{1,160}$/;
const REVISION_PATTERN = /^sha256:[a-f0-9]{64}:(?:0|[1-9]\d*)$/;
const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');

export class WorkspaceError extends Error {
  constructor(code) {
    super(code);
    this.name = 'WorkspaceError';
    this.code = code;
  }
}

function fail(code) { throw new WorkspaceError(code); }
function iso(value = Date.now()) { return new Date(value).toISOString(); }
function object(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function validID(value) { return typeof value === 'string' && ID_PATTERN.test(value); }
function validInteger(value, minimum, maximum) {
  return Number.isSafeInteger(value) && value >= minimum && value <= maximum;
}
function revisionOf(bytes) { return `sha256:${sha256(bytes)}:${bytes.length}`; }
function normalizeSeparators(value) { return value.replaceAll('\\', '/'); }

function validateRelative(value, code = 'INVALID_PATH') {
  if (typeof value !== 'string' || value.length < 1 || value.length > 1000 || value.includes('\0')) fail(code);
  if (path.isAbsolute(value) || /^[A-Za-z]:[\\/]/.test(value) || value.startsWith('\\\\')) fail('PATH_OUTSIDE_ROOT');
  const segments = normalizeSeparators(value).split('/');
  if (segments.some(segment => !segment || segment === '.' || segment === '..')) {
    if (segments.includes('..')) fail('PATH_OUTSIDE_ROOT');
    fail(code);
  }
  return segments.join('/');
}

function validateScope(scope) {
  if (!Array.isArray(scope) || scope.length < 1 || scope.length > 100) fail('INVALID_SCOPE');
  return [...new Set(scope.map(item => {
    if (typeof item !== 'string') fail('INVALID_SCOPE');
    if (item.endsWith('/**')) return `${validateRelative(item.slice(0, -3), 'INVALID_SCOPE')}/**`;
    return validateRelative(item, 'INVALID_SCOPE');
  }))];
}

function scopeIncludes(scope, relative) {
  return scope.some(entry => entry.endsWith('/**')
    ? relative === entry.slice(0, -3) || relative.startsWith(`${entry.slice(0, -3)}/`)
    : relative === entry);
}

function isInside(child, parent) {
  const relative = path.relative(parent, child);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function canonicalFuturePathSync(absolute) {
  let current = absolute;
  const suffix = [];
  for (;;) {
    try {
      fsSync.lstatSync(current);
      return path.join(fsSync.realpathSync(current), ...suffix);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const parent = path.dirname(current);
      if (parent === current) fail('STATE_PATH_BLOCKED');
      suffix.unshift(path.basename(current));
      current = parent;
    }
  }
}

async function deepestExisting(absolute) {
  let current = absolute;
  const suffix = [];
  for (;;) {
    try {
      await fs.lstat(current);
      return { current, suffix };
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const parent = path.dirname(current);
      if (parent === current) fail('PATH_OUTSIDE_ROOT');
      suffix.unshift(path.basename(current));
      current = parent;
    }
  }
}

async function canonicalize(rootReal, value) {
  const requested = validateRelative(value);
  const lexical = path.resolve(rootReal, ...requested.split('/'));
  if (!isInside(lexical, rootReal) || lexical === rootReal) fail('PATH_OUTSIDE_ROOT');
  const { current, suffix } = await deepestExisting(lexical);
  let ancestor;
  try { ancestor = await fs.realpath(current); }
  catch { fail('PATH_UNRESOLVED'); }
  const canonical = path.join(ancestor, ...suffix);
  if (!isInside(canonical, rootReal) || canonical === rootReal) fail('PATH_OUTSIDE_ROOT');
  return {
    absolute: canonical,
    relative: normalizeSeparators(path.relative(rootReal, canonical)),
    requested,
  };
}

function isSecretPath(relative) {
  const normalized = normalizeSeparators(relative).toLowerCase();
  if (normalized === 'scripts/sync-secrets-to-env.js') return false;
  const basename = normalized.slice(normalized.lastIndexOf('/') + 1);
  if (basename.endsWith('.example')) return false;
  return basename === '.env' || basename === '.env.local' || basename === 'auth.json' ||
    basename.endsWith('.pem') || basename.endsWith('.key') || normalized.includes('token') || normalized.includes('secret');
}

async function boundedRead(file, maximum) {
  let handle;
  try { handle = await fs.open(file, 'r'); }
  catch (error) {
    if (error.code === 'ENOENT') return null;
    if (error.code === 'EISDIR') fail('PATH_NOT_FILE');
    throw error;
  }
  try {
    const stat = await handle.stat();
    if (!stat.isFile()) fail('PATH_NOT_FILE');
    const chunks = [];
    let total = 0;
    for (;;) {
      const chunk = Buffer.allocUnsafe(Math.min(64 * 1024, maximum + 1 - total));
      const { bytesRead } = await handle.read(chunk, 0, chunk.length, null);
      if (bytesRead === 0) break;
      chunks.push(chunk.subarray(0, bytesRead));
      total += bytesRead;
      if (total > maximum) fail('FILE_TOO_LARGE');
    }
    return Buffer.concat(chunks, total);
  } finally { await handle.close(); }
}

async function atomicWrite(file, bytes, token) {
  const parent = path.dirname(file);
  try {
    const stat = await fs.stat(parent);
    if (!stat.isDirectory()) fail('PARENT_NOT_FOUND');
  } catch (error) {
    if (error instanceof WorkspaceError) throw error;
    if (error.code === 'ENOENT') fail('PARENT_NOT_FOUND');
    throw error;
  }
  let mode = 0o644;
  try { mode = (await fs.stat(file)).mode & 0o777; }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const temporary = path.join(parent, `.${path.basename(file)}.shared-checkout-${token}.tmp`);
  let handle;
  try {
    handle = await fs.open(temporary, 'wx', mode);
    await handle.writeFile(bytes);
    await handle.sync();
    await handle.close();
    handle = undefined;
    await fs.rename(temporary, file);
  } finally {
    if (handle) await handle.close().catch(() => {});
    await fs.rm(temporary, { force: true }).catch(() => {});
  }
}

async function atomicJson(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const temporary = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
  let handle;
  try {
    handle = await fs.open(temporary, 'wx', 0o600);
    await handle.writeFile(`${JSON.stringify(value, null, 2)}\n`);
    await handle.sync();
    await handle.close();
    handle = undefined;
    await fs.rename(temporary, file);
  } finally {
    if (handle) await handle.close().catch(() => {});
    await fs.rm(temporary, { force: true }).catch(() => {});
  }
}

function validTask(value) {
  return object(value) && value.contract === 'shared-checkout-task-v1' && value.schemaVersion === 1 &&
    validID(value.taskID) && object(value.owner) && validID(value.owner.sessionID) &&
    Number.isSafeInteger(value.owner.pid) && value.owner.pid > 0 && typeof value.owner.host === 'string' &&
    Array.isArray(value.scope) && value.scope.length > 0 && value.scope.every(item => typeof item === 'string') &&
    TASK_STATUSES.has(value.status) && typeof value.report === 'string' &&
    Number.isFinite(Date.parse(value.heartbeatAt)) && Number.isFinite(Date.parse(value.expiresAt));
}

function validLease(value, expectedContract) {
  return object(value) && value.contract === expectedContract && value.schemaVersion === 1 &&
    validID(value.owner?.sessionID) && validID(value.owner?.taskID) &&
    Number.isSafeInteger(value.owner?.pid) && value.owner.pid > 0 &&
    typeof value.owner?.host === 'string' && /^[a-f0-9-]{36}$/.test(value.owner?.token ?? '') &&
    Number.isFinite(Date.parse(value.startedAt)) && typeof value.target === 'string';
}

function processAlive(pid) {
  try { process.kill(pid, 0); return true; }
  catch (error) {
    if (error.code === 'ESRCH') return false;
    if (error.code === 'EPERM') return true;
    return null;
  }
}

function validateRevision(value) {
  if (value !== ABSENT_REVISION && (typeof value !== 'string' || !REVISION_PATTERN.test(value))) fail('INVALID_REVISION');
  return value;
}

function validateBytes(value, maximum) {
  if (typeof value === 'string') value = Buffer.from(value);
  else if (value instanceof Uint8Array && !Buffer.isBuffer(value)) value = Buffer.from(value);
  if (!Buffer.isBuffer(value)) fail('INVALID_CONTENT');
  if (value.length > maximum) fail('INPUT_TOO_LARGE');
  return value;
}

async function parseJsonFile(file, invalidCode) {
  let text;
  try { text = await fs.readFile(file, 'utf8'); }
  catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  if (text.length > 64 * 1024) fail(invalidCode);
  try { return { value: JSON.parse(text), text }; }
  catch { fail(invalidCode); }
}

export function createWorkspace(options) {
  if (!object(options)) fail('INVALID_WORKSPACE');
  const rootInput = path.resolve(options.root ?? '');
  let rootReal;
  try { rootReal = fsSync.realpathSync(rootInput); }
  catch { fail('ROOT_NOT_FOUND'); }
  const allowed = [];
  if (!Array.isArray(options.allowedRoots) || options.allowedRoots.length === 0) fail('ROOT_NOT_WRITABLE');
  for (const candidate of options.allowedRoots) {
    try { allowed.push(fsSync.realpathSync(path.resolve(candidate))); }
    catch { /* Отсутствующая configured workspace не расширяет доступ. */ }
  }
  if (!allowed.some(candidate => isInside(rootReal, candidate))) fail('ROOT_NOT_WRITABLE');
  if (!validID(options.sessionID) || !validID(options.taskID)) fail('INVALID_ID');

  const stateLexical = path.resolve(options.stateRoot ?? path.join(rootReal, '.reports/shared-checkout/v1'));
  const reportsRoot = path.join(rootReal, '.reports');
  if (!isInside(stateLexical, reportsRoot)) fail('STATE_PATH_BLOCKED');
  const stateInput = canonicalFuturePathSync(stateLexical);
  if (!isInside(stateInput, rootReal) || normalizeSeparators(path.relative(rootReal, stateInput)).split('/')[0] !== '.reports') fail('STATE_PATH_BLOCKED');
  const maximum = options.maxBytes ?? DEFAULT_MAX_BYTES;
  if (!validInteger(maximum, 1, 16 * 1024 * 1024)) fail('INVALID_LIMIT');
  const tasksDirectory = path.join(stateInput, 'tasks');
  const leasesDirectory = path.join(stateInput, 'leases/files');
  const resourcesDirectory = path.join(stateInput, 'leases/resources');
  const mutationsDirectory = path.join(stateInput, 'mutations/files');
  const eventsDirectory = path.join(stateInput, 'mutations/events');
  const taskFile = path.join(tasksDirectory, `${sha256(options.taskID)}.json`);
  const identity = { sessionID: options.sessionID, taskID: options.taskID };

  async function task() {
    const parsed = await parseJsonFile(taskFile, 'TASK_RECORD_INVALID');
    if (!parsed) fail('TASK_NOT_REGISTERED');
    if (!validTask(parsed.value) || parsed.value.taskID !== identity.taskID) fail('TASK_RECORD_INVALID');
    if (parsed.value.owner.sessionID !== identity.sessionID) fail('TASK_OWNER_MISMATCH');
    return parsed.value;
  }

  async function target(value, { requireTask = true } = {}) {
    const resolved = await canonicalize(rootReal, value);
    if (isSecretPath(resolved.requested) || isSecretPath(resolved.relative)) fail('SECRET_PATH_BLOCKED');
    if (requireTask) {
      const record = await task();
      if (!scopeIncludes(record.scope, resolved.relative)) fail('SCOPE_BLOCKED');
    }
    return resolved;
  }

  async function inspect(file, expectedTarget, expectedContract) {
    let bytes;
    try { bytes = await fs.readFile(file); }
    catch (error) {
      if (error.code === 'ENOENT') return { state: 'MISSING' };
      throw error;
    }
    if (bytes.length > 16 * 1024) return { state: 'UNKNOWN', bytes };
    let value;
    try { value = JSON.parse(bytes.toString('utf8')); }
    catch { return { state: 'UNKNOWN', bytes }; }
    if (!validLease(value, expectedContract) || value.target !== expectedTarget) return { state: 'UNKNOWN', bytes, value };
    if (value.owner.host !== os.hostname()) return { state: 'UNKNOWN', bytes, value };
    const alive = processAlive(value.owner.pid);
    return { state: alive === true ? 'LIVE' : alive === false ? 'DEAD' : 'UNKNOWN', bytes, value };
  }

  async function recover(file, observed, grace) {
    if (observed.state === 'UNKNOWN') fail('LEASE_RECOVERY_UNKNOWN');
    if (observed.state !== 'DEAD') return false;
    if (Date.now() - Date.parse(observed.value.startedAt) < grace) return false;
    const tombstone = `${file}.${process.pid}.${crypto.randomUUID()}.orphan`;
    try { await fs.rename(file, tombstone); }
    catch (error) {
      if (error.code === 'ENOENT') return true;
      throw error;
    }
    const moved = await fs.readFile(tombstone);
    if (!moved.equals(observed.bytes)) {
      try { await fs.rename(tombstone, file); } catch { /* Fail closed below. */ }
      fail('LEASE_RECOVERY_UNKNOWN');
    }
    await fs.rm(tombstone, { force: true });
    return true;
  }

  async function acquireCoordinator(file, deadline, signal, busyCode) {
    const token = crypto.randomUUID();
    const serialized = `${JSON.stringify({
      contract: 'shared-checkout-coordinator-v1', schemaVersion: 1,
      owner: { ...identity, pid: process.pid, host: os.hostname(), token }, startedAt: iso(),
    })}\n`;
    for (;;) {
      if (signal?.aborted) fail('CANCELLED');
      let handle;
      try {
        handle = await fs.open(file, 'wx', 0o600);
        await handle.writeFile(serialized);
        await handle.sync();
        await handle.close();
        handle = undefined;
        let released = false;
        return async () => {
          if (released) return;
          let current;
          try { current = await fs.readFile(file, 'utf8'); }
          catch (error) { if (error.code === 'ENOENT') fail('COORDINATOR_OWNER_CHANGED'); throw error; }
          if (current !== serialized) fail('COORDINATOR_OWNER_CHANGED');
          await fs.unlink(file);
          released = true;
        };
      } catch (error) {
        if (handle) await handle.close().catch(() => {});
        if (error.code !== 'EEXIST') throw error;
      }
      if (Date.now() >= deadline) fail(busyCode);
      await sleep(Math.min(20, Math.max(1, deadline - Date.now())));
    }
  }

  async function acquireNamedLease({ leasePath, target: leaseTarget, contract }, leaseOptions = {}) {
    const waitMs = leaseOptions.waitMs ?? DEFAULT_WAIT_MS;
    const recoveryGraceMs = leaseOptions.recoveryGraceMs ?? DEFAULT_RECOVERY_GRACE_MS;
    if (!validInteger(waitMs, 0, 60_000) || !validInteger(recoveryGraceMs, 0, 24 * 60 * 60 * 1000)) fail('INVALID_LIMIT');
    if (leaseOptions.signal?.aborted) fail('CANCELLED');
    const coordinatorPath = `${leasePath}.coordinator`;
    const owner = {
      contract, schemaVersion: 1,
      owner: { ...identity, pid: process.pid, host: os.hostname(), token: crypto.randomUUID() },
      target: leaseTarget, startedAt: iso(),
    };
    const serialized = `${JSON.stringify(owner)}\n`;
    const deadline = Date.now() + waitMs;
    for (;;) {
      if (leaseOptions.signal?.aborted) fail('CANCELLED');
      const releaseCoordinator = await acquireCoordinator(coordinatorPath, deadline, leaseOptions.signal, 'LEASE_BUSY');
      try {
        let observed = await inspect(leasePath, leaseTarget, contract);
        if (observed.state !== 'MISSING' && await recover(leasePath, observed, recoveryGraceMs)) {
          observed = { state: 'MISSING' };
        }
        if (observed.state === 'MISSING') {
          let handle;
          try {
            handle = await fs.open(leasePath, 'wx', 0o600);
            await handle.writeFile(serialized);
            await handle.sync();
            await handle.close();
            handle = undefined;
          } finally { if (handle) await handle.close().catch(() => {}); }
          let released = false;
          return {
            leasePath,
            owner,
            async release() {
              if (released) return;
              let current;
              try { current = await fs.readFile(leasePath, 'utf8'); }
              catch (error) { if (error.code === 'ENOENT') fail('LEASE_OWNER_CHANGED'); throw error; }
              if (current !== serialized) fail('LEASE_OWNER_CHANGED');
              await fs.unlink(leasePath);
              released = true;
            },
          };
        }
      } finally { await releaseCoordinator(); }
      if (Date.now() >= deadline) fail('LEASE_BUSY');
      await sleep(Math.min(20, Math.max(1, deadline - Date.now())));
    }
  }

  async function acquireResolvedLease(resolved, leaseOptions = {}) {
    await fs.mkdir(leasesDirectory, { recursive: true, mode: 0o700 });
    return acquireNamedLease({
      leasePath: path.join(leasesDirectory, `${sha256(resolved.relative)}.json`),
      target: resolved.relative,
      contract: 'shared-checkout-file-lease-v1',
    }, leaseOptions);
  }

  function mutationFile(resolved) {
    return path.join(mutationsDirectory, `${sha256(resolved.relative)}.json`);
  }

  async function mutationGeneration(resolved) {
    const parsed = await parseJsonFile(mutationFile(resolved), 'MUTATION_RECORD_INVALID');
    let generation = 0;
    if (parsed) {
      const value = parsed.value;
      if (!object(value) || value.contract !== 'shared-checkout-mutation-v1' || value.schemaVersion !== 1 ||
          value.target !== resolved.relative || !Number.isSafeInteger(value.generation) || value.generation < 1) {
        fail('MUTATION_RECORD_INVALID');
      }
      generation = value.generation;
    }
    let names = [];
    try { names = await fs.readdir(eventsDirectory); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    const prefix = `${sha256(resolved.relative)}-`;
    for (const name of names) {
      if (!name.startsWith(prefix) || !/^[a-f0-9]{64}-\d{16}\.json$/.test(name)) continue;
      generation = Math.max(generation, Number(name.slice(65, 81)));
    }
    return generation;
  }

  async function reserveMutation(resolved) {
    const generation = await mutationGeneration(resolved);
    if (generation === Number.MAX_SAFE_INTEGER) fail('MUTATION_GENERATION_EXHAUSTED');
    const next = generation + 1;
    await fs.mkdir(mutationsDirectory, { recursive: true, mode: 0o700 });
    await atomicJson(mutationFile(resolved), {
      contract: 'shared-checkout-mutation-v1', schemaVersion: 1,
      target: resolved.relative, generation: next,
      owner: { ...identity }, changedAt: iso(),
    });
    return next;
  }

  async function recordMutation(resolved, generation, revision) {
    await fs.mkdir(eventsDirectory, { recursive: true, mode: 0o700 });
    const id = `${sha256(resolved.relative)}-${String(generation).padStart(16, '0')}.json`;
    await atomicJson(path.join(eventsDirectory, id), {
      contract: 'shared-checkout-event-v1', schemaVersion: 1, id,
      path: resolved.relative, generation, revision,
      owner: { ...identity }, changedAt: iso(),
    });
  }

  async function acquireFileLease(value, leaseOptions = {}) {
    return acquireResolvedLease(await target(value), leaseOptions);
  }

  async function acquireResourceLease(resource, leaseOptions = {}) {
    if (typeof resource !== 'string' || !/^[a-z0-9][a-z0-9._:-]{0,159}$/.test(resource)) fail('INVALID_RESOURCE');
    await task();
    await fs.mkdir(resourcesDirectory, { recursive: true, mode: 0o700 });
    return acquireNamedLease({
      leasePath: path.join(resourcesDirectory, `${sha256(resource)}.json`),
      target: resource,
      contract: 'shared-checkout-resource-lease-v1',
    }, leaseOptions);
  }

  async function read(value) {
    const resolved = await target(value);
    const bytes = await boundedRead(resolved.absolute, maximum);
    return { path: resolved.relative, revision: bytes === null ? ABSENT_REVISION : revisionOf(bytes), bytes };
  }

  async function resolve(value) {
    const resolved = await target(value);
    return { path: resolved.relative, absolute: resolved.absolute };
  }

  async function readTracked(value, readOptions = {}) {
    const resolved = await target(value);
    const lease = await acquireResolvedLease(resolved, readOptions);
    try {
      const bytes = await boundedRead(resolved.absolute, maximum);
      return {
        path: resolved.relative,
        revision: bytes === null ? ABSENT_REVISION : revisionOf(bytes),
        bytes,
        generation: await mutationGeneration(resolved),
      };
    } finally { await lease.release(); }
  }

  async function write(value, writeOptions = {}) {
    const expected = validateRevision(writeOptions.expectedRevision);
    const bytes = validateBytes(writeOptions.bytes, maximum);
    const resolved = await target(value);
    const lease = await acquireResolvedLease(resolved, writeOptions);
    try {
      const current = await boundedRead(resolved.absolute, maximum);
      const currentRevision = current === null ? ABSENT_REVISION : revisionOf(current);
      if (currentRevision !== expected) fail('STALE_BASE');
      const generation = await reserveMutation(resolved);
      await atomicWrite(resolved.absolute, bytes, lease.owner.owner.token);
      const stored = await boundedRead(resolved.absolute, maximum);
      const revision = stored === null ? ABSENT_REVISION : revisionOf(stored);
      const intended = revisionOf(bytes);
      if (revision !== intended) fail('POST_WRITE_CHANGED');
      await recordMutation(resolved, generation, revision);
      return { path: resolved.relative, revision, generation };
    } finally { await lease.release(); }
  }

  async function remove(value, removeOptions = {}) {
    const expected = validateRevision(removeOptions.expectedRevision);
    if (expected === ABSENT_REVISION) fail('DELETE_REQUIRES_REVISION');
    const resolved = await target(value);
    const lease = await acquireResolvedLease(resolved, removeOptions);
    try {
      const current = await boundedRead(resolved.absolute, maximum);
      const currentRevision = current === null ? ABSENT_REVISION : revisionOf(current);
      if (currentRevision !== expected) fail('STALE_BASE');
      const generation = await reserveMutation(resolved);
      await fs.unlink(resolved.absolute);
      if (await boundedRead(resolved.absolute, maximum) !== null) fail('POST_WRITE_CHANGED');
      await recordMutation(resolved, generation, ABSENT_REVISION);
      return { path: resolved.relative, revision: ABSENT_REVISION, generation };
    } finally { await lease.release(); }
  }

  async function register(registerOptions = {}) {
    const scope = validateScope(registerOptions.scope);
    const report = validateRelative(registerOptions.report, 'INVALID_REPORT');
    const ttlMs = registerOptions.ttlMs ?? 60_000;
    const status = registerOptions.status ?? 'ACTIVE';
    if (!validInteger(ttlMs, 1, 24 * 60 * 60 * 1000) || !TASK_STATUSES.has(status)) fail('INVALID_TASK');
    await fs.mkdir(tasksDirectory, { recursive: true, mode: 0o700 });
    const releaseCoordinator = await acquireCoordinator(
      `${taskFile}.coordinator`, Date.now() + DEFAULT_WAIT_MS, undefined, 'TASK_BUSY',
    );
    try {
      const previous = await parseJsonFile(taskFile, 'TASK_RECORD_INVALID');
      if (previous) {
        if (!validTask(previous.value) || previous.value.taskID !== identity.taskID) fail('TASK_RECORD_INVALID');
        if (previous.value.owner.sessionID !== identity.sessionID) fail('TASK_OWNER_MISMATCH');
      }
      const now = Date.now();
      const record = {
        contract: 'shared-checkout-task-v1', schemaVersion: 1, taskID: identity.taskID,
        owner: { sessionID: identity.sessionID, pid: process.pid, host: os.hostname() },
        scope, status, report,
        startedAt: previous?.value.startedAt ?? iso(now), heartbeatAt: iso(now), expiresAt: iso(now + ttlMs),
      };
      await atomicJson(taskFile, record);
      return record;
    } finally { await releaseCoordinator(); }
  }

  async function status() {
    const tasks = [];
    const issues = [];
    let names = [];
    try { names = await fs.readdir(tasksDirectory); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    for (const name of names.filter(item => /^[a-f0-9]{64}\.json$/.test(item)).sort()) {
      try {
        const parsed = await parseJsonFile(path.join(tasksDirectory, name), 'TASK_RECORD_INVALID');
        if (!parsed || !validTask(parsed.value)) throw new WorkspaceError('TASK_RECORD_INVALID');
        tasks.push({ ...parsed.value, effectiveStatus: ACTIVE_STATUSES.has(parsed.value.status) && Date.parse(parsed.value.expiresAt) <= Date.now() ? 'STALE' : parsed.value.status });
      } catch (error) { issues.push({ code: error.code ?? 'TASK_RECORD_INVALID', record: name }); }
    }
    return { root: rootReal, tasks, issues };
  }

  async function changes(changeOptions = {}) {
    const seen = changeOptions.seen ?? [];
    const limit = changeOptions.limit ?? 50;
    if (!Array.isArray(seen) || seen.length > 100_000 || seen.some(id => typeof id !== 'string' || !/^[a-f0-9]{64}-\d{16}\.json$/.test(id)) ||
        !validInteger(limit, 1, 100)) fail('INVALID_CURSOR');
    const acknowledged = new Set(seen);
    let names = [];
    try { names = await fs.readdir(eventsDirectory); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    const events = [];
    for (const name of names.filter(item => /^[a-f0-9]{64}-\d{16}\.json$/.test(item) && !acknowledged.has(item))) {
      const parsed = await parseJsonFile(path.join(eventsDirectory, name), 'MUTATION_EVENT_INVALID');
      const value = parsed?.value;
      if (!object(value) || value.contract !== 'shared-checkout-event-v1' || value.schemaVersion !== 1 ||
          value.id !== name || typeof value.path !== 'string' || sha256(value.path) !== name.slice(0, 64) ||
          !validID(value.owner?.sessionID) || !validID(value.owner?.taskID) ||
          !Number.isSafeInteger(value.generation) || value.generation < 1 ||
          value.generation !== Number(name.slice(65, 81)) ||
          (value.revision !== ABSENT_REVISION && !REVISION_PATTERN.test(value.revision)) ||
          !Number.isFinite(Date.parse(value.changedAt))) fail('MUTATION_EVENT_INVALID');
      events.push(value);
    }
    events.sort((left, right) => left.changedAt.localeCompare(right.changedAt) || left.id.localeCompare(right.id));
    const page = events.slice(0, limit);
    return {
      events: page,
      acknowledged: [...seen, ...page.map(event => event.id)],
      hasMore: events.length > page.length,
    };
  }

  return Object.freeze({
    root: rootReal, stateRoot: stateInput, identity: Object.freeze({ ...identity }),
    register, status, resolve, read, readTracked, write, delete: remove, changes,
    acquireFileLease, acquireResourceLease,
  });
}
