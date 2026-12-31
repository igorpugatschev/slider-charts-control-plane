import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { runOwnedCli } from '../../graphify-freshness-hook.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const evidenceRoot = path.join(root, '.reports/environment-unification-orchestration/eu6-implementation');
const python = path.join(root, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');

function alive(pid) {
  if (!pid) return false;
  try { process.kill(pid, 0); return true; }
  catch (error) { return error.code !== 'ESRCH'; }
}

async function copyFile(sourceRoot, targetRoot, relative) {
  await fs.mkdir(path.dirname(path.join(targetRoot, relative)), { recursive: true });
  await fs.copyFile(path.join(sourceRoot, relative), path.join(targetRoot, relative));
}

async function fixture(t) {
  await fs.mkdir(evidenceRoot, { recursive: true });
  const dir = await fs.mkdtemp(path.join(evidenceRoot, 'fixture-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  for (const relative of ['scripts/graphify-workspace.mjs', 'scripts/graphify/paths.mjs', 'configs/mcp/graphify.json']) {
    await copyFile(root, dir, relative);
  }
  for (const name of await fs.readdir(path.join(root, 'scripts/graphify'))) {
    if (name.endsWith('.mjs')) await copyFile(root, dir, `scripts/graphify/${name}`);
  }
  for (const name of await fs.readdir(path.join(root, 'scripts'))) {
    if (/^graphify_.*\.py$/.test(name)) await copyFile(root, dir, `scripts/${name}`);
  }
  const fakeExtractor = String.raw`import json, os, pathlib, subprocess, sys, time
manifest = pathlib.Path(sys.argv[sys.argv.index('--manifest') + 1])
out = pathlib.Path(sys.argv[sys.argv.index('--out') + 1])
fault = os.environ.get('GRAPHIFY_TEST_FAULT', 'success')
counter = os.environ.get('GRAPHIFY_TEST_INVOCATIONS')
if counter:
    with open(counter, 'a', encoding='utf-8') as stream: stream.write('extract\n')
if os.environ.get('GRAPHIFY_TEST_EXTRACTOR_PID'):
    pathlib.Path(os.environ['GRAPHIFY_TEST_EXTRACTOR_PID']).write_text(str(os.getpid()))
if fault == 'hang':
    worker = subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(3600)'])
    pathlib.Path(os.environ['GRAPHIFY_TEST_WORKER_PID']).write_text(str(worker.pid))
    print('FAKE_EXTRACTOR_HANG_READY', flush=True)
    time.sleep(3600)
if fault == 'throw':
    print('FAKE_EXTRACTOR_THROW', flush=True)
    sys.exit(7)
delay = float(os.environ.get('GRAPHIFY_TEST_DELAY_MS', '0')) / 1000
if delay: time.sleep(delay)
source = json.loads(manifest.read_text(encoding='utf-8'))['source_root']
graph_dir = out / 'graphify-out'
graph_dir.mkdir(parents=True, exist_ok=True)
(graph_dir / 'graph.json').write_text(json.dumps({'nodes': [{'id': 'fixture-node', 'label': 'fixture', 'file_type': 'code', 'source_file': 'a.ts'}], 'links': []}), encoding='utf-8')
health = {'schema_version': 1, 'pipeline_status': 'SUCCESS', 'extraction_status': 'COMPLETE', 'parser_errors': [], 'resolver_failures': []}
pathlib.Path(os.environ['GRAPHIFY_EXTRACTION_HEALTH']).write_text(json.dumps(health), encoding='utf-8')
`;
  await fs.writeFile(path.join(dir, 'scripts/graphify_extract.py'), fakeExtractor);
  await fs.writeFile(path.join(dir, '.gitignore'), '.reports/\n__pycache__/\n');
  await fs.writeFile(path.join(dir, 'README.md'), '# EU6 fixture\n');
  await fs.writeFile(path.join(dir, 'a.ts'), 'export const value = 1;\n');
  await runOwnedCli('git', ['init', '-q'], { cwd: dir, timeout: 3000 });
  await runOwnedCli('git', ['add', '.'], { cwd: dir, timeout: 3000 });
  await runOwnedCli('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture'], { cwd: dir, timeout: 3000 });
  const config = JSON.parse(await fs.readFile(path.join(dir, 'configs/mcp/graphify.json'), 'utf8'));
  const project = path.join(dir, config.workspace_directory, 'slider-charts-control-plane');
  const registry = path.join(dir, config.workspace_directory, 'registry.json');
  const graph = path.join(project, config.project_graph_directory, 'graph.json');
  const lock = path.join(project, '.refresh.lock');
  const invocations = path.join(dir, '.reports', 'invocations.log');
  const extractorPid = path.join(dir, '.reports', 'extractor.pid');
  const workerPid = path.join(dir, '.reports', 'worker.pid');
  const launcher = path.join(dir, '.reports', 'launcher.mjs');
  await fs.mkdir(path.dirname(invocations), { recursive: true });
  await fs.writeFile(launcher, `
    import { spawn } from 'node:child_process';
    const [cwd, envJson, ...args] = process.argv.slice(2);
    const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...JSON.parse(envJson) }, stdio: 'inherit', windowsHide: true });
    child.once('error', error => { console.error(error.message); process.exitCode = 1; });
    child.once('exit', (code, signal) => { process.exitCode = code ?? (signal ? 1 : 0); });
  `);
  const env = {
    GRAPHIFY_PYTHON: python,
    GRAPHIFY_TEST_INVOCATIONS: invocations,
    GRAPHIFY_TEST_EXTRACTOR_PID: extractorPid,
    GRAPHIFY_TEST_WORKER_PID: workerPid,
    GRAPHIFY_REFRESH_TIMEOUT_MS: '4000',
    GRAPHIFY_CLEANUP_GRACE_MS: '500',
  };
  return { dir, project, registry, graph, lock, invocations, extractorPid, workerPid, launcher, env };
}

async function cli(f, args, env = {}, timeout = 4000) {
  try {
    const result = await runOwnedCli(process.execPath, [f.launcher, f.dir, JSON.stringify({ ...f.env, ...env }), 'scripts/graphify-workspace.mjs', ...args], {
      cwd: f.dir, timeout,
    });
    return { code: 0, ...result };
  } catch (error) {
    return { code: error.code ?? 1, stdout: error.stdout ?? '', stderr: error.stderr ?? '', message: error.message };
  }
}

async function establishValid(f) {
  const result = await cli(f, ['--refresh', 'slider-charts-control-plane'], { GRAPHIFY_TEST_FAULT: 'success', GRAPHIFY_REFRESH_TIMEOUT_MS: '8000' }, 12000);
  assert.equal(result.code, 0, result.stderr || result.message);
  const registry = JSON.parse(await fs.readFile(f.registry, 'utf8'));
  const entry = registry.repositories.find(item => item.name === 'slider-charts-control-plane');
  return {
    graph: await fs.readFile(f.graph),
    registry: await fs.readFile(f.registry),
    health: await fs.readFile(entry.health_file),
    healthFile: entry.health_file,
  };
}

test('direct --ensure ограничивает hung extractor, завершает своё дерево и сохраняет last-valid publication', async t => {
  const f = await fixture(t);
  const prior = await establishValid(f);
  await fs.writeFile(path.join(f.dir, 'a.ts'), 'export const value = 2;\n');
  const started = Date.now();
  const result = await cli(f, ['--ensure', 'slider-charts-control-plane'], { GRAPHIFY_TEST_FAULT: 'hang' }, 8000);
  const elapsed = Date.now() - started;
  assert.notEqual(result.code, 0);
  assert.ok(elapsed < 6000, `ensure не bounded: ${elapsed}ms`);
  assert.match(result.stderr + result.stdout, /"status":"FALLBACK_REQUIRED"/);
  assert.match(result.stderr + result.stdout, /"attempt_status":"refresh-failed"/);
  assert.match(result.stderr + result.stdout, /"reason_code":"GRAPHIFY_REFRESH_TIMEOUT"/);
  const extractorPid = Number(await fs.readFile(f.extractorPid, 'utf8'));
  const workerPid = Number(await fs.readFile(f.workerPid, 'utf8'));
  assert.equal(alive(extractorPid), false, `extractor ${extractorPid} жив`);
  assert.equal(alive(workerPid), false, `worker ${workerPid} жив`);
  assert.equal(fsSync.existsSync(f.lock), false);
  assert.deepEqual(await fs.readFile(f.graph), prior.graph);
  assert.deepEqual(await fs.readFile(f.registry), prior.registry);
  assert.deepEqual(await fs.readFile(prior.healthFile), prior.health);
  const attempt = JSON.parse(await fs.readFile(path.join(f.project, 'last-attempt.json'), 'utf8'));
  assert.equal(attempt.status, 'refresh-failed');
  assert.equal(attempt.reason_code, 'GRAPHIFY_REFRESH_TIMEOUT');
  assert.equal(attempt.cleanup, 'OWN_PROCESS_TREE_STOPPED');
  assert.equal(attempt.lock, 'RELEASED');
  assert.equal(attempt.last_valid_graph, 'PRESERVED_NOT_CURRENT');
});

test('owner throw освобождает exact own lock и возвращает стабильный typed fallback', async t => {
  const f = await fixture(t);
  const prior = await establishValid(f);
  await fs.writeFile(path.join(f.dir, 'a.ts'), 'export const value = 3;\n');
  const result = await cli(f, ['--ensure', 'slider-charts-control-plane'], { GRAPHIFY_TEST_FAULT: 'throw', GRAPHIFY_REFRESH_TIMEOUT_MS: '8000' }, 12000);
  assert.notEqual(result.code, 0);
  assert.match(result.stderr + result.stdout, /"reason_code":"GRAPHIFY_REFRESH_FAILED"/);
  assert.equal(fsSync.existsSync(f.lock), false);
  assert.deepEqual(await fs.readFile(f.graph), prior.graph);
  assert.deepEqual(await fs.readFile(f.registry), prior.registry);
});

test('same-input forced failure сохраняет immutable READY graph, health и registry', async t => {
  const f = await fixture(t);
  const prior = await establishValid(f);

  const failed = await cli(f, ['--refresh', 'slider-charts-control-plane'], {
    GRAPHIFY_TEST_FAULT: 'throw',
    GRAPHIFY_REFRESH_TIMEOUT_MS: '8000',
  }, 12000);
  assert.notEqual(failed.code, 0);

  const checked = await cli(f, ['--check', 'slider-charts-control-plane'], {}, 8000);
  assert.equal(checked.code, 0, checked.stderr || checked.message);
  assert.match(checked.stdout, /freshness=CURRENT/);
  assert.deepEqual(await fs.readFile(f.graph), prior.graph);
  assert.deepEqual(await fs.readFile(f.registry), prior.registry);
  assert.deepEqual(await fs.readFile(prior.healthFile), prior.health);

  const attempt = JSON.parse(await fs.readFile(path.join(f.project, 'last-attempt.json'), 'utf8'));
  assert.equal(attempt.status, 'refresh-failed');
  assert.equal(attempt.last_valid_graph, 'PRESERVED_NOT_CURRENT');
  assert.notEqual(attempt.phase_events_file, JSON.parse(prior.registry).repositories[0].phase_events_file);
});

test('spawn ENOENT возвращает typed rejection и caller finally освобождает lock', async t => {
  const f = await fixture(t);
  const moduleUrl = pathToFileURL(path.join(f.dir, 'scripts/graphify-workspace.mjs')).href;
  const processUrl = pathToFileURL(path.join(f.dir, 'scripts/graphify/owned-process.mjs')).href;
  const missing = path.join(f.dir, 'missing-executable.exe');
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    import fs from 'node:fs';
    import { acquireFileLock } from ${JSON.stringify(moduleUrl)};
    import { runOwnedProcess } from ${JSON.stringify(processUrl)};
    const lock = ${JSON.stringify(f.lock)};
    const release = acquireFileLock(lock);
    let caught;
    try {
      await runOwnedProcess(${JSON.stringify(missing)}, [], { timeoutMs: 500, phase: 'spawn-fixture' });
    } catch (error) {
      caught = { name: error.name, reason_code: error.reason_code, phase: error.phase, cleanup: error.cleanup };
    } finally {
      release();
    }
    console.log(JSON.stringify({ caught, lockRemains: fs.existsSync(lock) }));
  `], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  const stdout = [];
  const stderr = [];
  child.stdout.on('data', chunk => stdout.push(chunk));
  child.stderr.on('data', chunk => stderr.push(chunk));
  const [code] = await once(child, 'exit');
  assert.equal(code, 0, Buffer.concat(stderr).toString());
  const result = JSON.parse(Buffer.concat(stdout).toString());
  assert.deepEqual(result.caught, {
    name: 'GraphifyProcessError',
    reason_code: 'GRAPHIFY_PROCESS_SPAWN_FAILED',
    phase: 'spawn-fixture',
    cleanup: 'NOT_STARTED',
  });
  assert.equal(result.lockRemains, false);
});

test('ошибка spawn Windows killer остаётся typed и не объявляет cleanup подтверждённым', { skip: process.platform !== 'win32' }, async t => {
  const f = await fixture(t);
  const processUrl = pathToFileURL(path.join(f.dir, 'scripts/graphify/owned-process.mjs')).href;
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    import path from 'node:path';
    import { spawnSync } from 'node:child_process';
    import { runOwnedProcess } from ${JSON.stringify(processUrl)};
    const originalPath = process.env.PATH;
    let workerPid;
    let settlement;
    let failure;
    try {
      process.env.PATH = '';
      await runOwnedProcess(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
        timeoutMs: 100,
        cleanupGraceMs: 100,
        phase: 'killer-fixture',
        onSpawn: worker => { workerPid = worker.pid; },
        onSettled: result => { settlement = result; },
      });
    } catch (error) {
      failure = { name: error.name, reason_code: error.reason_code, cleanup: error.cleanup };
    } finally {
      process.env.PATH = originalPath;
      if (workerPid) {
        spawnSync(path.join(process.env.SystemRoot, 'System32', 'taskkill.exe'), ['/PID', String(workerPid), '/T', '/F'], {
          stdio: 'ignore', windowsHide: true, timeout: 5000,
        });
      }
    }
    console.log(JSON.stringify({ failure, settlement }));
  `], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  const stdout = [];
  const stderr = [];
  child.stdout.on('data', chunk => stdout.push(chunk));
  child.stderr.on('data', chunk => stderr.push(chunk));
  const [code] = await once(child, 'exit');
  assert.equal(code, 0, Buffer.concat(stderr).toString());
  const result = JSON.parse(Buffer.concat(stdout).toString());
  assert.deepEqual(result.failure, {
    name: 'GraphifyProcessError',
    reason_code: 'GRAPHIFY_CLEANUP_FAILED',
    cleanup: 'OWN_PROCESS_TREE_UNVERIFIED',
  });
  assert.equal(result.settlement.worker_state, 'unknown');
  assert.equal(result.settlement.cleanup, 'OWN_PROCESS_TREE_UNVERIFIED');
});

test('исключения stdout/stderr consumer дают typed rejection и caller finally', async t => {
  const dir = await fs.mkdtemp(path.join(evidenceRoot, 'callback-fixture-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const workspaceUrl = pathToFileURL(path.join(root, 'scripts/graphify-workspace.mjs')).href;
  const hookUrl = pathToFileURL(path.join(root, 'scripts/graphify-freshness-hook.mjs')).href;
  for (const stream of ['stdout', 'stderr']) {
    const lock = path.join(dir, `${stream}.lock`);
    const workerFile = path.join(dir, `${stream}-worker.json`);
    const output = stream === 'stdout' ? "console.log('ready')" : "console.error('ready')";
    const callback = stream === 'stdout' ? 'onStdout' : 'onStderr';
    const child = spawn(process.execPath, ['--input-type=module', '-e', `
      import fs from 'node:fs';
      import { acquireFileLock } from ${JSON.stringify(workspaceUrl)};
      import { runOwnedCli } from ${JSON.stringify(hookUrl)};
      const lock = ${JSON.stringify(lock)};
      const release = acquireFileLock(lock);
      let caught;
      try {
        await runOwnedCli(process.execPath, ['-e', ${JSON.stringify(`require('node:fs').writeFileSync(${JSON.stringify(workerFile)}, JSON.stringify({pid:process.pid}));${output};setInterval(()=>{},1000);`)}], {
          timeout: 2000,
          cleanupGraceMs: 500,
          ${callback}() { throw new Error('CALLBACK_FAILURE_${stream}'); },
        });
      } catch (error) {
        caught = { name: error.name, reason_code: error.reason_code, cleanup: error.cleanup };
      } finally {
        release();
      }
      console.log(JSON.stringify({ caught, lockRemains: fs.existsSync(lock) }));
    `], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    const stdout = [];
    const stderr = [];
    child.stdout.on('data', chunk => stdout.push(chunk));
    child.stderr.on('data', chunk => stderr.push(chunk));
    const [code] = await once(child, 'exit');
    assert.equal(code, 0, `${stream}: ${Buffer.concat(stderr).toString()}`);
    const result = JSON.parse(Buffer.concat(stdout).toString());
    const workerPid = JSON.parse(await fs.readFile(workerFile, 'utf8')).pid;
    assert.deepEqual(result.caught, {
      name: 'GraphifyProcessError',
      reason_code: 'GRAPHIFY_CONSUMER_CALLBACK_FAILED',
      cleanup: 'OWN_PROCESS_TREE_STOPPED',
    });
    assert.equal(result.lockRemains, false);
    assert.equal(alive(workerPid), false, `${stream}: worker ${workerPid} жив`);
  }
});

test('Windows killer lifecycle целиком ограничен cleanup grace', { skip: process.platform !== 'win32' }, async t => {
  const f = await fixture(t);
  const processUrl = pathToFileURL(path.join(f.dir, 'scripts/graphify/owned-process.mjs')).href;
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    import cp from 'node:child_process';
    import { syncBuiltinESMExports } from 'node:module';
    const original = cp.spawn;
    let killerPid;
    let killerStartedAt;
    let workerPid;
    cp.spawn = (command, args, options) => {
      if (command === 'taskkill') {
        killerStartedAt = Date.now();
        const killer = original(process.execPath, ['-e', 'setTimeout(()=>{},1200)'], options);
        killerPid = killer.pid;
        return killer;
      }
      return original(command, args, options);
    };
    syncBuiltinESMExports();
    const { runOwnedProcess } = await import(${JSON.stringify(processUrl)});
    let killerElapsedMs;
    let failure;
    let settlement;
    try {
      await runOwnedProcess(process.execPath, ['-e', 'setInterval(()=>{},1000)'], {
        timeoutMs: 100,
        cleanupGraceMs: 50,
        onSpawn: worker => { workerPid = worker.pid; },
        onSettled: result => { settlement = result; },
      });
    } catch (error) {
      failure = { reason_code: error.reason_code, cleanup: error.cleanup };
    } finally {
      killerElapsedMs = killerStartedAt === undefined ? null : Date.now() - killerStartedAt;
      if (workerPid) cp.spawnSync('taskkill', ['/PID', String(workerPid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 5000 });
      if (killerPid) cp.spawnSync('taskkill', ['/PID', String(killerPid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 5000 });
    }
    console.log(JSON.stringify({ killerElapsedMs, failure, settlement }));
  `], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  const stdout = [];
  const stderr = [];
  child.stdout.on('data', chunk => stdout.push(chunk));
  child.stderr.on('data', chunk => stderr.push(chunk));
  const [code] = await once(child, 'exit');
  assert.equal(code, 0, Buffer.concat(stderr).toString());
  const result = JSON.parse(Buffer.concat(stdout).toString());
  assert.equal(typeof result.killerElapsedMs, 'number', 'taskkill не был запущен');
  assert.ok(result.killerElapsedMs < 700, `killer lifecycle не bounded: ${result.killerElapsedMs}ms`);
  assert.deepEqual(result.failure, {
    reason_code: 'GRAPHIFY_CLEANUP_FAILED',
    cleanup: 'OWN_PROCESS_TREE_UNVERIFIED',
  });
  assert.equal(result.settlement.worker_state, 'unknown');
  assert.equal(result.settlement.cleanup, 'OWN_PROCESS_TREE_UNVERIFIED');
});

test('waiter timeout не останавливает active owner, а foreign/unknown lock не восстанавливается', async t => {
  const f = await fixture(t);
  const moduleUrl = pathToFileURL(path.join(f.dir, 'scripts/graphify-workspace.mjs')).href;
  const holder = spawn(process.execPath, ['--input-type=module', '-e', `
    import { acquireFileLock } from ${JSON.stringify(moduleUrl)};
    const release = acquireFileLock(${JSON.stringify(f.lock)});
    process.on('message', message => { if (message === 'release') { release(); process.disconnect(); } });
    process.send('held');
  `], { stdio: ['ignore', 'pipe', 'pipe', 'ipc'], windowsHide: true });
  t.after(() => { if (holder.exitCode === null) holder.kill(); });
  await once(holder, 'message');
  const owner = await fs.readFile(f.lock, 'utf8');
  const waiting = await cli(f, ['--ensure', 'slider-charts-control-plane'], { GRAPHIFY_REFRESH_TIMEOUT_MS: '1200' }, 5000);
  assert.notEqual(waiting.code, 0);
  assert.match(waiting.stderr + waiting.stdout, /"reason_code":"GRAPHIFY_LOCKED"/);
  assert.equal(holder.exitCode, null);
  assert.equal(await fs.readFile(f.lock, 'utf8'), owner);
  holder.send('release');
  assert.equal((await once(holder, 'exit'))[0], 0);

  const foreign = JSON.stringify({ pid: process.pid, host: 'foreign-host', token: 'foreign', started_at: new Date(0).toISOString() });
  await fs.writeFile(f.lock, foreign);
  const refused = await cli(f, ['--ensure', 'slider-charts-control-plane'], { GRAPHIFY_REFRESH_TIMEOUT_MS: '1200' }, 5000);
  assert.notEqual(refused.code, 0);
  assert.match(refused.stderr + refused.stdout, /"reason_code":"GRAPHIFY_LOCKED"/);
  assert.equal(await fs.readFile(f.lock, 'utf8'), foreign);
});

test('crash-owner без начатого worker остаётся fail-closed до ручной диагностики', async t => {
  const f = await fixture(t);
  const moduleUrl = pathToFileURL(path.join(f.dir, 'scripts/graphify-workspace.mjs')).href;
  const crashed = spawn(process.execPath, ['--input-type=module', '-e', `
    import { acquireFileLock } from ${JSON.stringify(moduleUrl)};
    acquireFileLock(${JSON.stringify(f.lock)});
    process.exit(23);
  `], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  assert.equal((await once(crashed, 'exit'))[0], 23);
  assert.equal(fsSync.existsSync(f.lock), true);
  const original = await fs.readFile(f.lock, 'utf8');
  const result = await cli(f, ['--ensure', 'slider-charts-control-plane'], { GRAPHIFY_REFRESH_TIMEOUT_MS: '1200' }, 5000);
  assert.notEqual(result.code, 0);
  assert.match(result.stderr + result.stdout, /"reason_code":"GRAPHIFY_LOCKED"/);
  assert.equal(await fs.readFile(f.lock, 'utf8'), original);
  const audits = (await fs.readdir(f.project)).filter(name => name.startsWith('.refresh.lock.recovered-'));
  assert.equal(audits.length, 0);
});

test('два concurrent public --ensure запускают ровно один extractor и оба получают CURRENT', async t => {
  const f = await fixture(t);
  await establishValid(f);
  await fs.writeFile(f.invocations, '');
  await fs.writeFile(path.join(f.dir, 'a.ts'), 'export const value = 4;\n');
  const env = { GRAPHIFY_TEST_FAULT: 'success', GRAPHIFY_TEST_DELAY_MS: '300', GRAPHIFY_REFRESH_TIMEOUT_MS: '8000' };
  const results = await Promise.all([
    cli(f, ['--ensure', 'slider-charts-control-plane'], env, 12000),
    cli(f, ['--ensure', 'slider-charts-control-plane'], env, 12000),
  ]);
  assert.deepEqual(results.map(result => result.code), [0, 0], results.map(result => result.stderr).join('\n'));
  assert.equal((await fs.readFile(f.invocations, 'utf8')).trim().split(/\r?\n/).filter(Boolean).length, 1);
  for (const result of results) assert.match(result.stdout, /freshness=CURRENT/);
});
