const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const run = promisify(execFile);
const root = path.resolve(__dirname, '../../..');

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'qa-graphify-fallback-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  for (const relative of [
    'scripts/codex-hooks', 'scripts/graphify-freshness-hook.mjs',
    'scripts/graphify-workspace.mjs', 'scripts/graphify/paths.mjs',
    'scripts/graphify/owned-process.mjs',
    'scripts/graphify_extract.py', 'scripts/graphify_integrity.py',
    'scripts/graphify_inputs.py', 'scripts/graphify_identity.py',
    'scripts/graphify_bindings.py', 'configs/mcp/graphify.json',
  ]) {
    await fs.mkdir(path.dirname(path.join(dir, relative)), { recursive: true });
    await fs.cp(path.join(root, relative), path.join(dir, relative), { recursive: true });
  }
  const config = JSON.parse(await fs.readFile(path.join(root, 'configs/codex-hooks.slider-diagram.json'), 'utf8'));
  config.workspace = { controlPlane: { path: dir, access: 'read-write' } };
  config.requiredContextFiles = ['PROJECT_STATUS.md'];
  const configPath = path.join(dir, 'configs/hook.json');
  await fs.writeFile(configPath, JSON.stringify(config));
  await fs.writeFile(path.join(dir, 'PROJECT_STATUS.md'), '# Статус fixture\n');
  await fs.writeFile(path.join(dir, '.gitignore'), '.reports/\n');
  const git = args => run('git', ['-C', dir, ...args]);
  await git(['init', '-q']);
  await git(['add', '.']);
  await git(['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture']);
  const env = { ...process.env, GRAPHIFY_PYTHON: process.execPath };
  delete env.GRAPHIFY_EXECUTABLE;
  // Node не исполняет Python metadata-запрос: настоящий CLI должен выдать
  // отказ runtime/version, а не требовать установленный Graphify у теста.
  const hook = async phase => {
    try {
      const result = await run(process.execPath, ['scripts/codex-hooks/run-codex-hook.js', '--config', configPath, '--phase', phase], { cwd: dir, env });
      return { ...result, code: 0 };
    } catch (error) {
      if (typeof error.code !== 'number') throw error;
      return error;
    }
  };
  return { dir, hook };
}

for (const phase of ['pre-task', 'post-task']) {
  test(`${phase}: недоступный Graphify разрешает fallback без ложного READY`, async t => {
    const { dir, hook } = await fixture(t);
    const result = await hook(phase);
    assert.equal(result.code, 0, result.stdout);
    assert.match(result.stdout, /WARN graphify-ready: FALLBACK_REQUIRED/);
    assert.match(result.stdout, /refresh-failed/);
    assert.doesNotMatch(result.stdout, /PASS graphify-ready/);
    const attempt = JSON.parse(await fs.readFile(path.join(dir, '.reports/graphify/workspace/slider-charts-control-plane/last-attempt.json'), 'utf8'));
    assert.equal(attempt.status, 'refresh-failed');
    assert.equal(attempt.reason_code, 'GRAPHIFY_REFRESH_FAILED');
    assert.equal(attempt.last_valid_graph, 'NONE');
    assert.match(attempt.message, /Версия executable Graphify/);
    await assert.rejects(fs.readFile(path.join(dir, '.reports/graphify/workspace/registry.json')), { code: 'ENOENT' });
  });
}

test('fallback Graphify не разрешает секретный файл в изменениях', async t => {
  const { dir, hook } = await fixture(t);
  await fs.writeFile(path.join(dir, '.env'), 'FIXTURE_ONLY=not-a-secret\n');
  const result = await hook('pre-task');
  assert.equal(result.code, 1);
  assert.match(result.stdout, /FAIL forbidden-secret-files-not-in-status/);
  assert.match(result.stdout, /WARN graphify-ready: FALLBACK_REQUIRED/);
});

test('fallback Graphify не разрешает отсутствие обязательного контекста', async t => {
  const { dir, hook } = await fixture(t);
  await fs.unlink(path.join(dir, 'PROJECT_STATUS.md'));
  const result = await hook('pre-task');
  assert.equal(result.code, 1);
  assert.match(result.stdout, /FAIL required-context-exists/);
  assert.match(result.stdout, /WARN graphify-ready: FALLBACK_REQUIRED/);
});
