#!/usr/bin/env node
// EU4: bootstrap --check/--apply. Check — только чтение, без сети и установки;
// apply печатает план до выполнения и применяет только утверждённые шаги с
// явным подтверждением. Глобальные конфиги клиентов, GUI и установка продукта
// не входят. Инвентаризацию окружения ведёт doctor (EU1), bootstrap — потребитель.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { constants as fsConstants } from 'node:fs';
import { access, lstat, realpath, statfs } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { readBytes, readJson, parseJson, plainPath } from './safety.mjs';

const execute = promisify(execFile);
const { resolveLocalWorkspaces } = createRequire(import.meta.url)('../codex-hooks/lib/config.js');

export function fail(code) { throw new Error(`ENV_BOOTSTRAP_${code}`); }
export function bootstrapError(error) {
  const match = /^ENV_BOOTSTRAP_[A-Z_]+$/.exec(error?.message ?? '');
  return match ? match[0] : 'ENV_BOOTSTRAP_READ_FAILED';
}
const spawnEnv = { ...process.env, NODE_OPTIONS: '', GIT_OPTIONAL_LOCKS: '0', npm_config_update_notifier: 'false' };

export function parseArgs(argv) {
  const parsed = { mode: null, allow: new Set() };
  const args = [...argv];
  while (args.length) {
    const arg = args.shift();
    if (arg === '--check' || arg === '--apply') {
      if (parsed.mode) fail('USAGE');
      parsed.mode = arg.slice(2);
    } else if (arg === '--allow') {
      const value = args.shift();
      if (!/^[a-z0-9-]{1,64}$/.test(value ?? '')) fail('USAGE');
      parsed.allow.add(value);
    } else fail('USAGE');
  }
  if (!parsed.mode) fail('USAGE');
  if (parsed.allow.size && parsed.mode !== 'apply') fail('USAGE');
  return parsed;
}

// Минимальное подмножество semver-диапазонов engines (>, >=, <, <=, =, ^, ~,
// x-части, ||) без внешних зависимостей. Prerelease сравнивается лексикографически.
function parseVersion(text) {
  const match = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/.exec(String(text).trim());
  if (!match) return null;
  return { major: Number(match[1]), minor: match[2] === undefined ? null : Number(match[2]),
    patch: match[3] === undefined ? null : Number(match[3]), pre: match[4] ?? null };
}
function normalizePartial(text) {
  const parts = [];
  for (const part of String(text).split('.')) {
    if (/^\d+$/.test(part)) parts.push(part);
    else break; // x/X/* и посторонние токены обрезают младшие компоненты диапазона.
  }
  return parts.join('.');
}
const component = value => value ?? 0;
function compare(a, b) {
  for (const key of ['major', 'minor', 'patch']) {
    if (component(a[key]) !== component(b[key])) return component(a[key]) < component(b[key]) ? -1 : 1;
  }
  const left = a.pre ?? '', right = b.pre ?? '';
  if (left === right) return 0;
  if (!left) return 1;
  if (!right) return -1;
  return left < right ? -1 : 1;
}
const floor = value => ({ major: value.major, minor: component(value.minor), patch: component(value.patch), pre: value.pre });
const bumped = value => value.minor === null ? { major: value.major + 1, minor: 0, patch: 0, pre: null }
  : value.patch === null ? { major: value.major, minor: value.minor + 1, patch: 0, pre: null } : null;
function comparator(version, spec) {
  if (spec === '*' || spec === 'x' || spec === 'X' || spec === '') return true;
  const parsed = /^((?:>=|<=|>|<|=|\^|~)?)\s*(.*)$/.exec(spec);
  const op = parsed[1] || '=';
  const rest = normalizePartial(parsed[2]);
  if (rest === '' || rest === '*' || rest === 'x' || rest === 'X') return true;
  const range = parseVersion(rest);
  if (!range) return false;
  const partial = rest.split('.').length < 3;
  const base = floor(range);
  if (op === '^') {
    if (compare(version, base) < 0) return false;
    if (range.major > 0) return version.major === range.major;
    if (component(range.minor) > 0) return version.major === 0 && version.minor === component(range.minor);
    return version.major === 0 && version.minor === 0 && version.patch === component(range.patch);
  }
  if (op === '~') {
    if (compare(version, base) < 0) return false;
    if (range.minor === null) return version.major === range.major;
    return version.major === range.major && version.minor === range.minor;
  }
  if (!partial) {
    const order = compare(version, base);
    if (op === '>=') return order >= 0;
    if (op === '>') return order > 0;
    if (op === '<=') return order <= 0;
    if (op === '<') return order < 0;
    return order === 0;
  }
  const upper = bumped(range);
  if (op === '=') {
    if (range.minor === null) return version.major === range.major;
    return version.major === range.major && version.minor === range.minor;
  }
  if (op === '>=') return compare(version, base) >= 0;
  if (op === '>') return upper ? compare(version, upper) >= 0 : false;
  if (op === '<') return compare(version, base) < 0;
  return upper ? compare(version, upper) < 0 : true;
}
export function versionSatisfies(version, range) {
  const parsed = parseVersion(version);
  if (!parsed) return false;
  return String(range).trim().split('||').some(clause =>
    clause.trim().split(/\s+/).filter(Boolean).every(spec => comparator(parsed, spec)));
}

// ---------- офлайн-пробы (только чтение) ----------

async function npmCliPath() {
  // Разрешение как у штатных npm.cmd/npm.ps1: если в npm-префиксе установлен
  // свой npm, launcher использует именно его. Без .cmd через shell и без npx.
  if (process.platform !== 'win32') return 'npm';
  const adjacent = path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
  try {
    await plainPath(adjacent);
    if ((await lstat(adjacent)).isFile()) {
      try {
        const prefix = (await execute(process.execPath,
          [path.join(path.dirname(adjacent), 'npm-prefix.js')],
          { timeout: 8000, windowsHide: true, maxBuffer: 16 * 1024, env: spawnEnv })).stdout.trim();
        if (prefix) {
          const prefixCli = path.join(prefix, 'node_modules/npm/bin/npm-cli.js');
          await plainPath(prefixCli);
          if ((await lstat(prefixCli)).isFile()) return prefixCli;
        }
      } catch { /* префиксный npm не найден — используется смежный с runtime */ }
      return adjacent;
    }
  } catch { /* смежный npm отсутствует — искать по PATH */ }
  for (const dir of (process.env.PATH ?? '').split(path.delimiter).filter(Boolean)) {
    const candidate = path.join(dir, 'node_modules/npm/bin/npm-cli.js');
    try {
      await plainPath(candidate);
      if ((await lstat(candidate)).isFile()) return candidate;
    } catch { /* следующий установленный runtime, без загрузки пакета */ }
  }
  return fail('PROBE_UNAVAILABLE');
}
async function npmVersion() {
  const output = (await execute(process.platform === 'win32' ? process.execPath : 'npm',
    process.platform === 'win32' ? [await npmCliPath(), '--version'] : ['--version'],
    { timeout: 4000, windowsHide: true, maxBuffer: 64 * 1024, env: spawnEnv })).stdout.trim();
  if (!/^\d+(\.\d+)+/.test(output)) fail('PROBE_INVALID');
  return output;
}
async function gitHead(root) {
  const output = (await execute('git', ['--no-optional-locks', '-C', root, 'rev-parse', 'HEAD'],
    { timeout: 8000, windowsHide: true, maxBuffer: 16 * 1024, env: spawnEnv })).stdout.trim();
  if (!/^[a-f0-9]{40,64}$/.test(output)) fail('PROBE_INVALID');
  return output;
}
async function installedGraphify(root) {
  // Истина установки — резолюция самого venv (dist-info может быть несколько).
  const python = process.platform === 'win32' ? path.join(root, '.venv/Scripts/python.exe') : path.join(root, '.venv/bin/python');
  await plainPath(python);
  const output = (await execute(python, ['-c', "import importlib.metadata as m; print(m.version('graphifyy'))"],
    { timeout: 20000, windowsHide: true, maxBuffer: 16 * 1024 })).stdout.trim();
  if (!/^\d+\.\d+(\.\d+)?/.test(output)) fail('PROBE_INVALID');
  return output;
}
const NETWORK_DISK_TYPES = [0x6969, 0x517b, 0xff534d42, 0xfe534d42, 0x73757245];
const LOCAL_DISK_TYPES = [0xef53, 0x58465342, 0x9123683e, 0x01021994, 0x794c7630, 0x2fc12fc1];
async function driveType(candidate) {
  // Компактный аналог probes.localDisk: тот же признак диска, без остальных проб doctor.
  let existing = path.resolve(candidate);
  for (;;) {
    try { existing = await realpath(existing); break; }
    catch (error) {
      if (error.code !== 'ENOENT' || path.dirname(existing) === existing) return null;
      existing = path.dirname(existing);
    }
  }
  try {
    if (process.platform === 'win32') {
      if (existing.startsWith('\\\\')) return 'NETWORK';
      const output = (await execute('pwsh', ['-NoProfile', '-NonInteractive', '-Command',
        'Get-CimInstance Win32_LogicalDisk | Select-Object DeviceID,DriveType | ConvertTo-Json -Compress'],
      { timeout: 8000, windowsHide: true, maxBuffer: 256 * 1024, env: spawnEnv })).stdout.trim();
      const disk = [JSON.parse(output)].flat()
        .find(item => item.DeviceID?.toLowerCase() === path.parse(existing).root.slice(0, 2).toLowerCase());
      if (disk?.DriveType === 4) return 'NETWORK';
      if (disk?.DriveType === 3) return 'LOCAL';
      return null;
    }
    if (process.platform === 'darwin') {
      const output = (await execute('/sbin/mount', [], { timeout: 8000, windowsHide: true, maxBuffer: 256 * 1024 })).stdout;
      const mounts = output.split('\n').map(line => / on (.+) \(([^)]+)\)$/.exec(line)).filter(Boolean)
        .filter(match => existing === match[1] || existing.startsWith(match[1].replace(/\/$/, '') + '/'))
        .sort((a, b) => b[1].length - a[1].length);
      if (!mounts.length) return null;
      if (/\b(?:nfs|smbfs|webdav)\b/.test(mounts[0][2])) return 'NETWORK';
      if (/\blocal\b/.test(mounts[0][2])) return 'LOCAL';
      return null;
    }
    const type = Number((await statfs(existing)).type) >>> 0;
    if (NETWORK_DISK_TYPES.includes(type)) return 'NETWORK';
    if (LOCAL_DISK_TYPES.includes(type)) return 'LOCAL';
    return null;
  } catch { return null; }
}
async function accessState(dir) {
  try { await access(dir, fsConstants.W_OK | fsConstants.X_OK); return 'WRITABLE'; }
  catch (error) {
    if (error.code === 'EACCES' || error.code === 'EPERM') return 'DENIED';
    if (error.code === 'ENOENT') return 'MISSING';
    return 'UNKNOWN';
  }
}
async function frameworkRoot(root) {
  // Тот же resolver, что doctor/hook: канон + ignored локальный override.
  const config = await readJson(path.join(root, 'configs/codex-hooks.slider-diagram.json'));
  let override = {};
  try { override = await readJson(path.join(root, 'configs/codex-hooks.local.json')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const resolved = resolveLocalWorkspaces(config, root, process.platform, override)
    .workspace?.chartsAutotests?.path;
  if (!resolved || typeof resolved !== 'string') fail('RESOLVER_UNAVAILABLE');
  return resolved;
}
async function maybeText(file) {
  try { return (await readBytes(file, 64 * 1024)).toString('utf8'); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}
function nvmrcRange(raw) {
  const match = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?\s*$/.exec(raw?.trim() ?? '');
  if (!match) return null;
  return `=${[match[1], match[2], match[3]].filter(part => part !== undefined).join('.')}`;
}
async function environmentActual(root) {
  // extensions.mjs ждёт плоский inventory формата probes ({id, sha256, inherited}).
  const { captureEnvironment } = await import('./probes.mjs');
  const snapshot = await captureEnvironment(root);
  return [...snapshot.observations['plugins.global'].value, ...snapshot.observations['skills.global'].value];
}

// ---------- проверки ----------

const LOCK_SECTIONS = ['dependencies', 'devDependencies', 'optionalDependencies'];
function lockDrift(manifest, lock) {
  if (lock === null || typeof lock !== 'object' || Array.isArray(lock)
    || (lock.lockfileVersion !== 2 && lock.lockfileVersion !== 3)
    || lock.packages === null || typeof lock.packages !== 'object' || Array.isArray(lock.packages)) {
    return { reason: 'LOCK_FORMAT_UNSUPPORTED', drift: [] };
  }
  const rootEntry = lock.packages[''];
  if (rootEntry === null || typeof rootEntry !== 'object' || Array.isArray(rootEntry)) {
    return { reason: 'LOCK_ROOT_MISSING', drift: [] };
  }
  const drift = [];
  if (manifest.name && rootEntry.name && manifest.name !== rootEntry.name) {
    drift.push({ section: 'name', name: manifest.name, expected: manifest.name, actual: rootEntry.name });
  }
  for (const section of LOCK_SECTIONS) {
    const expected = manifest[section] !== null && typeof manifest[section] === 'object' ? manifest[section] : {};
    const actual = rootEntry[section] !== null && typeof rootEntry[section] === 'object' ? rootEntry[section] : {};
    for (const name of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
      if (expected[name] !== actual[name]) drift.push({ section, name, expected: expected[name] ?? null, actual: actual[name] ?? null });
    }
  }
  return { reason: drift.length ? 'OUT_OF_SYNC' : null, drift };
}

export async function runChecks(ctx) {
  const root = ctx.root ?? process.cwd();
  const home = ctx.home ?? os.homedir();
  const deps = {
    nodeVersion: process.version, npmVersion, gitHead, installedGraphify, driveType, accessState,
    extensionsUrl: null, importExtensions: url => import(url), environmentActual, ...ctx.deps,
  };
  let framework = null;
  try { framework = await frameworkRoot(root); } catch { framework = null; }
  let manifest = null;
  if (framework) {
    try { manifest = parseJson(await readBytes(path.join(framework, 'package.json'), 16 * 1024 * 1024)); }
    catch { manifest = null; }
  }
  let nodeVersion = deps.nodeVersion;
  if (typeof nodeVersion === 'function') nodeVersion = await nodeVersion();

  const checks = [];
  async function check(name, code, body) {
    const entry = { name, code, status: 'PASS', reason: null, details: null };
    try { Object.assign(entry, await body()); }
    catch (error) { entry.status = 'UNKNOWN'; entry.reason = bootstrapError(error).replace('ENV_BOOTSTRAP_', ''); }
    checks.push(entry);
  }

  await check('runtime', 'RUNTIME_VERSION_MISMATCH', async () => {
    if (!framework) return { status: 'UNKNOWN', reason: 'FRAMEWORK_UNRESOLVED' };
    if (!manifest) return { status: 'UNKNOWN', reason: 'MANIFEST_MISSING' };
    const engines = manifest.engines !== null && typeof manifest.engines === 'object' ? manifest.engines : {};
    const nodeRange = typeof engines.node === 'string' && engines.node.trim() ? engines.node : nvmrcRange(await maybeText(path.join(framework, '.nvmrc')));
    const npmRange = typeof engines.npm === 'string' && engines.npm.trim() ? engines.npm : null;
    if (!nodeRange && !npmRange) {
      return { status: 'UNKNOWN', reason: 'APPROVED_RUNTIME_MISSING', details: { source: 'framework engines/.nvmrc' } };
    }
    const npm = await deps.npmVersion(root);
    const problems = [];
    if (nodeRange && !versionSatisfies(nodeVersion, nodeRange)) problems.push({ runtime: 'node', approved: nodeRange, actual: nodeVersion });
    if (npmRange && !versionSatisfies(npm, npmRange)) problems.push({ runtime: 'npm', approved: npmRange, actual: npm });
    if (problems.length) return { status: 'FAIL', reason: 'RUNTIME_OUT_OF_RANGE', details: { problems } };
    return { status: 'PASS', details: { node: nodeVersion, npm, approved: { node: nodeRange ?? null, npm: npmRange } } };
  });

  await check('lockfile-presence', 'LOCKFILE_MISSING', async () => {
    if (!framework) return { status: 'UNKNOWN', reason: 'FRAMEWORK_UNRESOLVED' };
    let entry;
    try { entry = await lstat(path.join(framework, 'package-lock.json')); }
    catch (error) { if (error.code === 'ENOENT') return { status: 'FAIL', reason: 'NOT_FOUND' }; throw error; }
    if (!entry.isFile()) return { status: 'FAIL', reason: 'INVALID_ENTRY' };
    return { status: 'PASS', details: null };
  });

  await check('lockfile-integrity', 'LOCKFILE_DRIFT', async () => {
    if (!framework) return { status: 'UNKNOWN', reason: 'FRAMEWORK_UNRESOLVED' };
    if (!manifest) return { status: 'UNKNOWN', reason: 'MANIFEST_MISSING' };
    const lock = parseJson(await readBytes(path.join(framework, 'package-lock.json'), 16 * 1024 * 1024));
    const { reason, drift } = lockDrift(manifest, lock);
    if (reason === 'LOCK_FORMAT_UNSUPPORTED' || reason === 'LOCK_ROOT_MISSING') {
      return { status: 'FAIL', reason, details: { lockfileVersion: lock?.lockfileVersion ?? null } };
    }
    if (drift.length) return { status: 'FAIL', reason: 'OUT_OF_SYNC', details: { count: drift.length, drift: drift.slice(0, 8) } };
    return { status: 'PASS', details: { lockfileVersion: lock.lockfileVersion, packages: Object.keys(lock.packages).length - 1 } };
  });

  await check('graphify-version', 'GRAPHIFY_VERSION_DRIFT', async () => {
    const raw = await readBytes(path.join(root, 'requirements-tools.txt'));
    const pin = /^graphifyy(?:\[[^\]]*\])?==(\S+)\r?$/m.exec(raw.toString('utf8'))?.[1];
    if (!pin) return { status: 'UNKNOWN', reason: 'PIN_INVALID' };
    const installed = await deps.installedGraphify(root);
    if (installed !== pin) return { status: 'FAIL', reason: 'VERSION_MISMATCH', details: { pin, installed } };
    return { status: 'PASS', details: { pin, installed } };
  });

  await check('graphify-index', 'GRAPHIFY_INDEX_STALE', async () => {
    const registry = await readJson(path.join(root, '.reports/graphify/workspace/registry.json'));
    const entries = Array.isArray(registry?.repositories)
      ? registry.repositories.filter(entry => entry?.name === 'slider-charts-control-plane') : [];
    if (entries.length !== 1) return { status: 'FAIL', reason: 'RECEIPT_MISSING' };
    const entry = entries[0];
    if (entry.status !== 'READY' || entry.freshness_status !== 'CURRENT') {
      return { status: 'FAIL', reason: 'NOT_CURRENT', details: { status: entry.status ?? null, freshness: entry.freshness_status ?? null } };
    }
    let head;
    try { head = await deps.gitHead(root); }
    catch { return { status: 'UNKNOWN', reason: 'GIT_UNAVAILABLE' }; }
    if (head !== entry.source_sha) return { status: 'FAIL', reason: 'SOURCE_MOVED', details: { receipt: entry.source_sha ?? null, head } };
    return { status: 'PASS', details: { freshness: entry.freshness_status, source_sha: entry.source_sha } };
  });

  await check('global-extensions', 'GLOBAL_EXTENSION_DRIFT', async () => {
    let module;
    try { module = await deps.importExtensions(deps.extensionsUrl ?? new URL('./extensions.mjs', import.meta.url)); }
    catch (error) {
      if (error?.code === 'ERR_MODULE_NOT_FOUND' || error?.code === 'MODULE_NOT_FOUND') return { status: 'UNKNOWN', reason: 'MODULE_MISSING' };
      return { status: 'UNKNOWN', reason: 'IMPORT_FAILED' };
    }
    if (typeof module?.compareExtensions !== 'function') return { status: 'UNKNOWN', reason: 'CONTRACT_INVALID' };
    let expected;
    try {
      expected = typeof module.loadExpected === 'function'
        ? await module.loadExpected(root)
        : await readJson(path.join(root, 'configs/global-extensions.json'));
    } catch (error) {
      if (/NOT_FOUND/.test(error?.message ?? '')) return { status: 'UNKNOWN', reason: 'MANIFEST_MISSING' };
      return { status: 'UNKNOWN', reason: 'MANIFEST_INVALID' };
    }
    const actual = await deps.environmentActual(root);
    const result = await module.compareExtensions(expected, actual);
    if (result?.status === 'DRIFT') {
      return { status: 'FAIL', reason: 'EXTENSION_DRIFT', details: {
        extra: result.extra?.length ?? 0, missing: result.missing?.length ?? 0, modified: result.modified?.length ?? 0,
        sample: [...(result.extra ?? []), ...(result.missing ?? []), ...(result.modified ?? [])].slice(0, 8).map(item => item.id),
      } };
    }
    if (result?.status === 'INCOMPLETE') {
      return { status: 'UNKNOWN', reason: 'EXTENSION_INCOMPLETE', details: { count: result.incomplete?.length ?? 0 } };
    }
    if (result?.status === 'OK') return { status: 'PASS', details: null };
    return { status: 'UNKNOWN', reason: 'RESULT_INVALID' };
  });

  await check('state-drive', 'STATE_DIR_ON_NETWORK_DRIVE', async () => {
    const [state, reports] = [await deps.driveType(path.join(home, '.local/state')), await deps.driveType(path.join(root, '.reports'))];
    if (state === 'NETWORK' || reports === 'NETWORK') {
      return { status: 'FAIL', reason: 'NETWORK_MOUNT', details: { state, reports } };
    }
    if (state === null || reports === null) return { status: 'UNKNOWN', reason: 'DISK_TYPE_UNKNOWN', details: { state, reports } };
    return { status: 'PASS', details: { state, reports } };
  });

  await check('state-permissions', 'STATE_DIR_PERMISSIONS', async () => {
    const verdict = await deps.accessState(path.join(home, '.local/state'));
    if (verdict === 'DENIED') return { status: 'FAIL', reason: 'ACCESS_DENIED' };
    if (verdict === 'WRITABLE') return { status: 'PASS', details: null };
    if (verdict === 'MISSING') return { status: 'UNKNOWN', reason: 'STATE_DIR_MISSING' };
    return { status: 'UNKNOWN', reason: 'PROBE_UNAVAILABLE' };
  });

  const failed = checks.filter(entry => entry.status === 'FAIL');
  return {
    schema_version: 1, command: 'check',
    status: failed.length ? 'REFUSED' : 'READY',
    codes: failed.map(entry => entry.code),
    checks, exitCode: failed.length ? 1 : 0,
  };
}

// ---------- apply ----------

export const APPROVED_STEPS = new Map([
  ['npm-ci', { description: 'npm ci в charts-autotests (lock-файл — единственный источник зависимостей)' }],
]);

async function spawnStep(step) {
  try {
    await execute(step.file, step.args, { cwd: step.cwd, timeout: 900000, windowsHide: true, maxBuffer: 4 * 1024 * 1024, env: spawnEnv });
    return { exitCode: 0 };
  } catch (error) {
    return { exitCode: typeof error.code === 'number' ? error.code : 1 };
  }
}

export async function runApply(ctx, parsed, emit = () => {}) {
  const allow = [...parsed.allow];
  const plan = {
    schema_version: 1, command: 'apply', status: 'PLAN', allow,
    steps: [...APPROVED_STEPS].map(([id, step]) => ({ id, description: step.description })),
  };
  emit(plan);
  const result = { schema_version: 1, command: 'apply', status: 'REFUSED', reason: null, codes: [], executed: [], exitCode: 1 };
  const unapproved = allow.filter(id => !APPROVED_STEPS.has(id));
  if (unapproved.length) {
    result.reason = 'STEP_NOT_APPROVED';
    result.details = { unapproved };
    return { plan, result };
  }
  if (!allow.length) {
    result.reason = 'CONFIRMATION_MISSING';
    return { plan, result };
  }
  const report = await runChecks(ctx);
  if (report.status !== 'READY') {
    result.reason = 'CHECK_FAILED';
    result.codes = report.codes;
    return { plan, result };
  }
  for (const id of allow) {
    const cwd = await frameworkRoot(ctx.root ?? process.cwd());
    const step = { id, file: process.execPath, args: [await npmCliPath(), 'ci'], cwd };
    const started = Date.now();
    const outcome = await (ctx.deps?.runCommand ?? spawnStep)(step);
    result.executed.push({ id, exitCode: outcome?.exitCode ?? 1, wallMs: Date.now() - started });
  }
  result.status = 'EXECUTED';
  result.reason = null;
  result.exitCode = result.executed.some(step => step.exitCode !== 0) ? 1 : 0;
  return { plan, result };
}

// ---------- CLI ----------

async function main() {
  let parsed;
  try { parsed = parseArgs(process.argv.slice(2)); }
  catch {
    process.stderr.write('ENV_BOOTSTRAP_USAGE\nnode scripts/env/bootstrap.mjs --check | --apply [--allow <step>]\n');
    process.exitCode = 2;
    return;
  }
  const ctx = { root: process.cwd() };
  if (parsed.mode === 'check') {
    const report = await runChecks(ctx);
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    process.exitCode = report.exitCode;
    return;
  }
  const { result } = await runApply(ctx, parsed, payload => process.stdout.write(`${JSON.stringify(payload)}\n`));
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  process.exitCode = result.exitCode;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { process.stderr.write(`${bootstrapError(error)}\n`); process.exitCode = 1; });
}
