import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import {
  parseArgs, versionSatisfies, runChecks, runApply, APPROVED_STEPS,
} from '../../env/bootstrap.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const cli = path.join(root, 'scripts/env/bootstrap.mjs');
const base = path.join(root, '.reports/env/test-work');
const SHA40 = 'a'.repeat(40);

async function fixture() {
  await fs.mkdir(base, { recursive: true });
  return fs.mkdtemp(path.join(base, 'bootstrap-'));
}

const greenLock = () => ({
  name: 'fw', lockfileVersion: 3,
  packages: {
    '': { name: 'fw', dependencies: { a: '1.0.0' }, devDependencies: { b: '^2.0.0' } },
    'node_modules/a': { version: '1.0.0' },
  },
});
const greenManifest = () => ({ name: 'fw', dependencies: { a: '1.0.0' }, devDependencies: { b: '^2.0.0' } });

async function scaffold(dir, { lock = greenLock(), manifest = greenManifest(), engines = null,
  registry = { status: 'READY', freshness: 'CURRENT', sha: SHA40 }, pin = '0.9.102' } = {}) {
  await fs.mkdir(path.join(dir, 'framework'), { recursive: true });
  await fs.mkdir(path.join(dir, 'configs'), { recursive: true });
  await fs.mkdir(path.join(dir, '.reports/graphify/workspace'), { recursive: true });
  await fs.mkdir(path.join(dir, 'home'), { recursive: true });
  if (process.platform !== 'win32') {
    // Изолированная npm-проба: PATH не открывает системные git/python/pwsh.
    await fs.mkdir(path.join(dir, 'bin'), { recursive: true });
    await fs.writeFile(path.join(dir, 'npm-fixture.cjs'), "process.stdout.write('11.20.0\\n');\n");
    const quote = value => `'${value.replaceAll("'", "'\\''")}'`;
    await fs.writeFile(path.join(dir, 'bin/npm'),
      `#!/bin/sh\nexec ${quote(process.execPath)} ${quote(path.join(dir, 'npm-fixture.cjs'))} "$@"\n`, { mode: 0o700 });
  }
  const packageJson = { ...manifest };
  if (engines) packageJson.engines = engines;
  await fs.writeFile(path.join(dir, 'framework/package.json'), JSON.stringify(packageJson));
  if (lock !== null) await fs.writeFile(path.join(dir, 'framework/package-lock.json'), JSON.stringify(lock));
  await fs.writeFile(path.join(dir, 'requirements-tools.txt'), `graphifyy[mcp]==${pin}\ntree-sitter-sql==0.3.11\n`);
  await fs.writeFile(path.join(dir, 'configs/codex-hooks.slider-diagram.json'),
    JSON.stringify({ workspace: { chartsAutotests: { path: 'framework', access: 'full' } } }));
  await fs.writeFile(path.join(dir, '.reports/graphify/workspace/registry.json'),
    JSON.stringify({ repositories: [{ name: 'slider-charts-control-plane', schema_version: 2,
      status: registry.status, freshness_status: registry.freshness, source_sha: registry.sha }] }));
  return path.join(dir, 'framework');
}

const moduleNotFound = Object.assign(new Error('module not found'), { code: 'ERR_MODULE_NOT_FOUND' });

function greenCtx(dir, over = {}) {
  return {
    root: dir, home: path.join(dir, 'home'),
    deps: {
      nodeVersion: 'v22.22.0',
      npmVersion: async () => '10.9.4',
      gitHead: async () => SHA40,
      installedGraphify: async () => '0.9.102',
      driveType: async () => 'LOCAL',
      accessState: async () => 'WRITABLE',
      extensionsUrl: null,
      importExtensions: async () => { throw moduleNotFound; },
      environmentActual: async () => ({ plugins: [], skills: [] }),
      runCommand: async () => ({ exitCode: 0 }),
      ...over,
    },
  };
}

const byName = (report, name) => report.checks.find(check => check.name === name);

test('parseArgs: режимы, allow только с apply, неизвестное — typed usage', () => {
  assert.equal(parseArgs(['--check']).mode, 'check');
  const apply = parseArgs(['--apply', '--allow', 'npm-ci']);
  assert.equal(apply.mode, 'apply');
  assert.equal(apply.allow.has('npm-ci'), true);
  assert.throws(() => parseArgs([]), /ENV_BOOTSTRAP_USAGE/);
  assert.throws(() => parseArgs(['--frobnicate']), /ENV_BOOTSTRAP_USAGE/);
  assert.throws(() => parseArgs(['--check', '--allow', 'npm-ci']), /ENV_BOOTSTRAP_USAGE/);
  assert.throws(() => parseArgs(['--allow', 'npm-ci']), /ENV_BOOTSTRAP_USAGE/);
  assert.throws(() => parseArgs(['--apply', '--allow', 'not ok']), /ENV_BOOTSTRAP_USAGE/);
  assert.throws(() => parseArgs(['--apply', '--allow']), /ENV_BOOTSTRAP_USAGE/);
});

test('versionSatisfies: подмножество диапазонов engines без внешних зависимостей', () => {
  const cases = [
    ['v22.22.0', '>=22', true], ['v22.1.0', '>=22.12.1', false], ['v22.22.0', '>=22 <23', true],
    ['23.0.0', '>=22 <23', false], ['v22.22.0', '^22.11.0', true], ['v23.1.0', '^22.11.0', false],
    ['v22.22.0', '~22.22.0', true], ['v22.9.0', '~22.22.0', false], ['v22.22.0', '22.x', true],
    ['v21.5.0', '22.x', false], ['11.14.1', '>=10', true], ['9.2.1', '>=10', false],
    ['v22.22.0', '*', true], ['v20.1.0', '^20 || ^22', true], ['v21.0.0', '^20 || ^22', false],
    ['v0.2.5', '^0.2.3', true], ['v0.3.0', '^0.2.3', false],
  ];
  for (const [version, range, expected] of cases) assert.equal(versionSatisfies(version, range), expected, `${version} ~ ${range}`);
});

test('runChecks: зелёная фикстура — READY, exit 0, восемь PASS-проверок', async () => {
  const dir = await fixture();
  await scaffold(dir, { engines: { node: '>=22', npm: '>=10' } });
  await fs.mkdir(path.join(dir, 'configs'), { recursive: true });
  await fs.writeFile(path.join(dir, 'configs/global-extensions.json'), JSON.stringify({ stub: true }));
  const report = await runChecks(greenCtx(dir, {
    importExtensions: async () => ({ compareExtensions: async () => ({ status: 'OK' }) }),
  }));
  assert.equal(report.status, 'READY');
  assert.equal(report.exitCode, 0);
  assert.deepEqual(report.codes, []);
  assert.equal(report.checks.length, 8);
  assert.deepEqual(report.checks.map(check => check.status), Array(8).fill('PASS'));
  assert.deepEqual(report.checks.map(check => check.code), [
    'RUNTIME_VERSION_MISMATCH', 'LOCKFILE_MISSING', 'LOCKFILE_DRIFT', 'GRAPHIFY_VERSION_DRIFT',
    'GRAPHIFY_INDEX_STALE', 'GLOBAL_EXTENSION_DRIFT', 'STATE_DIR_ON_NETWORK_DRIVE', 'STATE_DIR_PERMISSIONS',
  ]);
});

test('RUNTIME_VERSION_MISMATCH: node/npm вне утверждённого диапазона engines', async () => {
  const dir = await fixture();
  await scaffold(dir, { engines: { node: '>=24', npm: '>=10' } });
  const nodeReport = await runChecks(greenCtx(dir));
  assert.equal(byName(nodeReport, 'runtime').status, 'FAIL');
  assert.equal(byName(nodeReport, 'runtime').code, 'RUNTIME_VERSION_MISMATCH');
  assert.deepEqual(nodeReport.codes, ['RUNTIME_VERSION_MISMATCH']);
  assert.equal(nodeReport.exitCode, 1);
  assert.equal(nodeReport.status, 'REFUSED');

  await scaffold(dir, { engines: { node: '>=22', npm: '>=11.9' } });
  const npmReport = await runChecks(greenCtx(dir));
  assert.equal(byName(npmReport, 'runtime').code, 'RUNTIME_VERSION_MISMATCH');
  assert.deepEqual(byName(npmReport, 'runtime').details.problems.map(item => item.runtime).sort(), ['npm']);
});

test('RUNTIME_VERSION_MISMATCH: .nvmrc без engines утверждает node-диапазон', async () => {
  const dir = await fixture();
  await scaffold(dir);
  await fs.writeFile(path.join(dir, 'framework/.nvmrc'), 'v24.0.0\n');
  const report = await runChecks(greenCtx(dir));
  assert.equal(byName(report, 'runtime').code, 'RUNTIME_VERSION_MISMATCH');
});

test('LOCKFILE_MISSING: package-lock.json отсутствует в charts-autotests', async () => {
  const dir = await fixture();
  await scaffold(dir, { lock: null });
  const report = await runChecks(greenCtx(dir));
  const presence = byName(report, 'lockfile-presence');
  assert.equal(presence.status, 'FAIL');
  assert.equal(presence.code, 'LOCKFILE_MISSING');
  assert.deepEqual(report.codes, ['LOCKFILE_MISSING']);
  assert.equal(report.status, 'REFUSED');
});

test('LOCKFILE_DRIFT: lock не соответствует manifest и формату npm ci', async () => {
  const dir = await fixture();
  const drifted = greenLock();
  drifted.packages[''].dependencies = { a: '2.0.0' };
  await scaffold(dir, { lock: drifted });
  const drift = await runChecks(greenCtx(dir));
  assert.equal(byName(drift, 'lockfile-integrity').code, 'LOCKFILE_DRIFT');
  assert.ok(byName(drift, 'lockfile-integrity').details.drift.some(item => item.name === 'a'));
  assert.equal(drift.status, 'REFUSED');

  const legacy = greenLock();
  legacy.lockfileVersion = 1;
  await scaffold(dir, { lock: legacy });
  const format = await runChecks(greenCtx(dir));
  assert.equal(byName(format, 'lockfile-integrity').code, 'LOCKFILE_DRIFT');
  assert.match(byName(format, 'lockfile-integrity').reason, /LOCK_FORMAT/);
});

test('GRAPHIFY_VERSION_DRIFT: установленный graphifyy не равен pin', async () => {
  const dir = await fixture();
  await scaffold(dir);
  const report = await runChecks(greenCtx(dir, { installedGraphify: async () => '0.9.94' }));
  const check = byName(report, 'graphify-version');
  assert.equal(check.status, 'FAIL');
  assert.equal(check.code, 'GRAPHIFY_VERSION_DRIFT');
  assert.deepEqual(check.details, { pin: '0.9.102', installed: '0.9.94' });
  assert.deepEqual(report.codes, ['GRAPHIFY_VERSION_DRIFT']);
});

test('GRAPHIFY_INDEX_STALE: receipt не CURRENT или HEAD ушёл вперёд', async () => {
  const dir = await fixture();
  await scaffold(dir, { registry: { status: 'READY', freshness: 'STALE', sha: SHA40 } });
  const stale = await runChecks(greenCtx(dir));
  assert.equal(byName(stale, 'graphify-index').code, 'GRAPHIFY_INDEX_STALE');
  assert.equal(stale.status, 'REFUSED');

  await scaffold(dir, { registry: { status: 'READY', freshness: 'CURRENT', sha: 'b'.repeat(40) } });
  const moved = await runChecks(greenCtx(dir));
  assert.equal(byName(moved, 'graphify-index').code, 'GRAPHIFY_INDEX_STALE');
  assert.match(byName(moved, 'graphify-index').reason, /SOURCE_MOVED/);
});

test('GLOBAL_EXTENSION_DRIFT: реальный compareExtensions даёт DRIFT и OK', async () => {
  const dir = await fixture();
  await scaffold(dir);
  await fs.mkdir(path.join(dir, 'configs'), { recursive: true });
  const sha = 'c'.repeat(64);
  await fs.writeFile(path.join(dir, 'configs/global-extensions.json'), JSON.stringify({
    contract: 'global-extensions-registry-v1', schemaVersion: 1,
    entries: [{ id: 'agents.demo', kind: 'skill', inherited: false,
      path: '$HOME/.agents/skills/demo', sha256: sha }],
  }));
  const importReal = async url => import(url);
  const mismatch = await runChecks(greenCtx(dir, {
    importExtensions: importReal,
    environmentActual: async () => [{ id: 'agents.demo', sha256: 'd'.repeat(64), inherited: true }],
  }));
  const check = byName(mismatch, 'global-extensions');
  assert.equal(check.status, 'FAIL');
  assert.equal(check.code, 'GLOBAL_EXTENSION_DRIFT');
  assert.deepEqual(check.details.sample, ['agents.demo']);
  assert.equal(check.details.modified, 1);
  const clean = await runChecks(greenCtx(dir, {
    importExtensions: importReal,
    environmentActual: async () => [{ id: 'agents.demo', sha256: sha, inherited: true }],
  }));
  assert.equal(byName(clean, 'global-extensions').status, 'PASS');
});

test('STATE_DIR_ON_NETWORK_DRIVE: сетевой диск состояния или отчётов', async () => {
  const dir = await fixture();
  await scaffold(dir);
  const report = await runChecks(greenCtx(dir, { driveType: async () => 'NETWORK' }));
  const check = byName(report, 'state-drive');
  assert.equal(check.status, 'FAIL');
  assert.equal(check.code, 'STATE_DIR_ON_NETWORK_DRIVE');
  assert.deepEqual(report.codes, ['STATE_DIR_ON_NETWORK_DRIVE']);
});

test('STATE_DIR_PERMISSIONS: каталог состояния недоступен на запись', async () => {
  const dir = await fixture();
  await scaffold(dir);
  const report = await runChecks(greenCtx(dir, { accessState: async () => 'DENIED' }));
  const check = byName(report, 'state-permissions');
  assert.equal(check.status, 'FAIL');
  assert.equal(check.code, 'STATE_DIR_PERMISSIONS');
  assert.equal(report.status, 'REFUSED');
});

test('GLOBAL_EXTENSION_DRIFT: MODULE_MISSING и MANIFEST_MISSING — UNKNOWN без отказа', async () => {
  const dir = await fixture();
  await scaffold(dir);
  const missing = await runChecks(greenCtx(dir));
  assert.equal(byName(missing, 'global-extensions').status, 'UNKNOWN');
  assert.equal(byName(missing, 'global-extensions').reason, 'MODULE_MISSING');
  const noManifest = await runChecks(greenCtx(dir, { importExtensions: async url => import(url) }));
  assert.equal(byName(noManifest, 'global-extensions').status, 'UNKNOWN');
  assert.equal(byName(noManifest, 'global-extensions').reason, 'MANIFEST_MISSING');
  assert.equal(noManifest.status, 'READY');
  assert.equal(noManifest.exitCode, 0);
});

test('runApply: без явного подтверждения план печатается, шаги не выполняются', async () => {
  const dir = await fixture();
  await scaffold(dir);
  let runs = 0;
  const ctx = greenCtx(dir, { runCommand: async () => { runs += 1; return { exitCode: 0 }; } });
  const { plan, result } = await runApply(ctx, parseArgs(['--apply']));
  assert.equal(plan.status, 'PLAN');
  assert.ok(plan.steps.some(step => step.id === 'npm-ci'));
  assert.equal(result.status, 'REFUSED');
  assert.equal(result.reason, 'CONFIRMATION_MISSING');
  assert.equal(result.exitCode, 1);
  assert.equal(runs, 0);
});

test('runApply: неутверждённый шаг отказан и не запускается', async () => {
  const dir = await fixture();
  await scaffold(dir);
  let runs = 0;
  const ctx = greenCtx(dir, { runCommand: async () => { runs += 1; return { exitCode: 0 }; } });
  const { result } = await runApply(ctx, parseArgs(['--apply', '--allow', 'format-disk']));
  assert.equal(result.status, 'REFUSED');
  assert.equal(result.reason, 'STEP_NOT_APPROVED');
  assert.equal(runs, 0);
  assert.ok(APPROVED_STEPS.has('npm-ci'));
  assert.equal(APPROVED_STEPS.has('format-disk'), false);
});

test('runApply: подтверждённый шаг не выполняется при отказавшем check', async () => {
  const dir = await fixture();
  await scaffold(dir, { engines: { node: '>=24', npm: '>=10' } });
  let runs = 0;
  const ctx = greenCtx(dir, { runCommand: async () => { runs += 1; return { exitCode: 0 }; } });
  const { result } = await runApply(ctx, parseArgs(['--apply', '--allow', 'npm-ci']));
  assert.equal(result.status, 'REFUSED');
  assert.equal(result.reason, 'CHECK_FAILED');
  assert.deepEqual(result.codes, ['RUNTIME_VERSION_MISMATCH']);
  assert.equal(runs, 0);
});

test('runApply: подтверждённый npm-ci на зелёном отчёте выполняет только whitelist-команду', async () => {
  const dir = await fixture();
  const framework = await scaffold(dir);
  const calls = [];
  const ctx = greenCtx(dir, {
    runCommand: async step => { calls.push(step); return { exitCode: 0 }; },
  });
  const { result } = await runApply(ctx, parseArgs(['--apply', '--allow', 'npm-ci']));
  assert.equal(result.status, 'EXECUTED');
  assert.equal(result.exitCode, 0);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].id, 'npm-ci');
  assert.equal(calls[0].cwd, framework);
  assert.equal(calls[0].args.includes('ci'), true);
});

async function tree(dir, prefix = '') {
  const entries = {};
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) Object.assign(entries, await tree(full, `${prefix}${entry.name}/`));
    else entries[`${prefix}${entry.name}`] = (await fs.readFile(full)).length;
  }
  return entries;
}

function runCli(dir, args) {
  // Только fixture npm на POSIX; Windows использует абсолютную npm-cli пробу.
  // Системные git/python/pwsh не должны делать фикстуру «актуальной».
  return spawnSync(process.execPath, [cli, ...args], {
    cwd: dir, encoding: 'utf8', windowsHide: true, timeout: 60000,
    env: { ...process.env, PATH: process.platform === 'win32' ? '' : path.join(dir, 'bin'), HOME: path.join(dir, 'home'), USERPROFILE: path.join(dir, 'home'), NODE_OPTIONS: '' },
    maxBuffer: 4 * 1024 * 1024,
  });
}

test('CLI --check: зелёная фикстура — exit 0, JSON READY, ни одного нового или изменённого файла', async () => {
  const dir = await fixture();
  await scaffold(dir, { engines: { node: '*', npm: '*' } });
  const before = await tree(dir);
  const result = runCli(dir, ['--check']);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.status, 'READY');
  assert.equal(report.exitCode, 0);
  assert.equal(byName(report, 'runtime').status, 'PASS');
  assert.equal(byName(report, 'lockfile-presence').status, 'PASS');
  assert.equal(byName(report, 'lockfile-integrity').status, 'PASS');
  assert.equal(byName(report, 'global-extensions').status, 'UNKNOWN');
  assert.deepEqual(await tree(dir), before);
});

test('CLI --apply: без подтверждения отказ, файлы не создаются и не меняются', async () => {
  const dir = await fixture();
  await scaffold(dir);
  const before = await tree(dir);
  const result = runCli(dir, ['--apply']);
  assert.equal(result.status, 1, result.stderr);
  const lines = result.stdout.trim().split('\n');
  const plan = JSON.parse(lines[0]);
  const applied = JSON.parse(lines.slice(1).join('\n'));
  assert.equal(plan.status, 'PLAN');
  assert.ok(plan.steps.some(step => step.id === 'npm-ci'));
  assert.equal(applied.status, 'REFUSED');
  assert.equal(applied.reason, 'CONFIRMATION_MISSING');
  assert.deepEqual(await tree(dir), before);
});

test('CLI: неизвестный флаг и allow без apply — typed usage-ошибка', async () => {
  const dir = await fixture();
  await scaffold(dir);
  const unknown = runCli(dir, ['--frobnicate']);
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /^ENV_BOOTSTRAP_USAGE/);
  assert.equal(unknown.stdout, '');
  const misplaced = runCli(dir, ['--check', '--allow', 'npm-ci']);
  assert.equal(misplaced.status, 2);
  assert.match(misplaced.stderr, /ENV_BOOTSTRAP_USAGE/);
});
